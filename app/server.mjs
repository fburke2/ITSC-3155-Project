import "dotenv/config"
import { createServer } from "node:http"
import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()
const port = Number(process.env.API_PORT ?? 3001)
const maxBodyBytes = 1024 * 1024
const maxClasses = 100
const sessionCookieName = "course_explorer_session"
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000
const maxLoginFailures = 3
const loginFailureWindowMs = 30_000
const loginLockoutMs = 10_000
const loginAttempts = new Map()

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function sendJson(response, status, data) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" })
  response.end(JSON.stringify(data))
}

async function readJsonBody(request) {
  const chunks = []
  let size = 0

  for await (const chunk of request) {
    size += chunk.length
    if (size > maxBodyBytes) {
      throw new RequestError(413, "Request body is too large.")
    }
    chunks.push(chunk)
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"))
  } catch {
    throw new RequestError(400, "Request body must be valid JSON.")
  }
}

function requireText(value, field, maxLength) {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.trim().length > maxLength
  ) {
    throw new RequestError(
      400,
      `${field} is required and must be no more than ${maxLength} characters.`
    )
  }
  return value.trim()
}

function parseDegreeSurvey(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RequestError(400, "A degree survey object is required.")
  }

  const school = requireText(value.school, "School", 255)
  const degree = requireText(value.degree, "Degree", 255)

  if (
    !Array.isArray(value.classes) ||
    value.classes.length === 0 ||
    value.classes.length > maxClasses
  ) {
    throw new RequestError(
      400,
      `Add between 1 and ${maxClasses} classes.`
    )
  }

  const classes = value.classes.map((classEntry, index) => {
    if (!classEntry || typeof classEntry !== "object" || Array.isArray(classEntry)) {
      throw new RequestError(400, `Class ${index + 1} must be an object.`)
    }

    const name = requireText(classEntry.name, `Class ${index + 1} name`, 255)
    const credits = classEntry.credits
    if (
      typeof credits !== "number" ||
      !Number.isFinite(credits) ||
      credits < 0 ||
      credits > 9999.9 ||
      Math.abs(credits * 2 - Math.round(credits * 2)) > 1e-8
    ) {
      throw new RequestError(
        400,
        `Class ${index + 1} credits must be a non-negative number in half-credit increments.`
      )
    }

    const description =
      classEntry.description === undefined
        ? ""
        : requireTextOrEmpty(classEntry.description, `Class ${index + 1} description`, 2000)

    return { name, credits, description }
  })

  return { school, degree, classes }
}

function parseSurvey(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RequestError(400, "A survey response object is required.")
  }
  if (value.version !== 1 || value.completed !== true) {
    throw new RequestError(400, "The survey response format is invalid.")
  }

  const degreeGoal = requireText(value.degreeGoal, "Degree goal", 255)
  if (
    value.hasDegree !== undefined &&
    typeof value.hasDegree !== "boolean"
  ) {
    throw new RequestError(400, "Has degree must be true or false.")
  }
  if (
    !Array.isArray(value.interests) ||
    value.interests.length === 0 ||
    value.interests.length > 50
  ) {
    throw new RequestError(400, "Choose between 1 and 50 interests.")
  }

  const interests = [...new Set(
    value.interests.map((interest, index) =>
      requireText(interest, `Interest ${index + 1}`, 100)
    ),
  )]
  return {
    degreeGoal,
    hasDegree: value.hasDegree ?? null,
    averageAnnualSalary:
      value.averageAnnualSalary === undefined
        ? null
        : requireText(value.averageAnnualSalary, "Annual salary range", 100),
    plannedDegree:
      value.plannedDegree === undefined
        ? null
        : requireText(value.plannedDegree, "Planned degree", 255),
    interests,
  }
}

function parseCourseSelection(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RequestError(400, "A course selection object is required.")
  }
  return {
    value: requireText(value.value, "Course value", 100),
    name: requireText(value.name, "Course name", 255),
    category: requireText(value.category, "Course category", 100),
  }
}

function requireTextOrEmpty(value, field, maxLength) {
  if (typeof value !== "string" || value.length > maxLength) {
    throw new RequestError(
      400,
      `${field} must be no more than ${maxLength} characters.`
    )
  }
  return value.trim()
}

function requireEmail(value) {
  if (typeof value !== "string") {
    throw new RequestError(400, "Email is required.")
  }
  const email = value.trim().toLowerCase()
  if (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RequestError(400, "Enter a valid email address.")
  }
  return email
}

function requirePassword(value) {
  if (typeof value !== "string" || value.length < 8 || value.length > 128) {
    throw new RequestError(
      400,
      "Password must be at least 8 characters and no more than 128 characters."
    )
  }
  return value
}

function getLoginLockoutUntil(email) {
  const attempt = loginAttempts.get(email)
  if (!attempt) return null

  const now = Date.now()
  if (attempt.lockedUntil && attempt.lockedUntil > now) {
    return attempt.lockedUntil
  }
  if (attempt.lockedUntil || attempt.windowExpiresAt <= now) {
    loginAttempts.delete(email)
  }
  return null
}

function recordFailedLogin(email) {
  const now = Date.now()
  const previous = loginAttempts.get(email)
  const attempt =
    previous && previous.windowExpiresAt > now
      ? previous
      : { failures: 0, windowExpiresAt: now + loginFailureWindowMs }

  attempt.failures += 1
  if (attempt.failures >= maxLoginFailures) {
    attempt.lockedUntil = now + loginLockoutMs
  }
  loginAttempts.set(email, attempt)
  return attempt.lockedUntil ?? null
}

function throwLoginLockout(lockedUntil) {
  const secondsRemaining = Math.ceil((lockedUntil - Date.now()) / 1000)
  throw new RequestError(
    429,
    `Too many incorrect password attempts. Try again in ${secondsRemaining} seconds.`
  )
}

export function hashPassword(password) {
  const salt = randomBytes(16).toString("base64")
  const derivedKey = scryptSync(password, salt, 64)
  return `scrypt$16384$8$1$${salt}$${derivedKey.toString("base64")}`
}

export function verifyPassword(password, storedHash) {
  try {
    const [algorithm, n, r, p, salt, hash] = storedHash.split("$")
    if (algorithm !== "scrypt" || !salt || !hash) return false
    const derivedKey = scryptSync(password, salt, 64, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
    })
    const suppliedKey = Buffer.from(hash, "base64")
    return (
      suppliedKey.length === derivedKey.length &&
      timingSafeEqual(suppliedKey, derivedKey)
    )
  } catch {
    return false
  }
}

function getSessionToken(request) {
  const cookieHeader = request.headers.cookie ?? ""
  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookieName}=`))
  return cookie?.slice(sessionCookieName.length + 1) ?? null
}

function hashSessionToken(token) {
  return createHash("sha256").update(token).digest("hex")
}

function setSessionCookie(response, token, maxAge) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : ""
  response.setHeader(
    "Set-Cookie",
    `${sessionCookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`,
  )
}

function clearSessionCookie(response) {
  setSessionCookie(response, "", 0)
}

async function getAuthenticatedUser(request, response) {
  const token = getSessionToken(request)
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    clearSessionCookie(response)
    throw new RequestError(401, "Sign in to continue.")
  }

  const session = await prisma.userSession.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: { select: { id: true, email: true } } },
  })
  if (!session || session.expiresAt <= new Date()) {
    if (session) {
      await prisma.userSession.delete({ where: { id: session.id } })
    }
    clearSessionCookie(response)
    throw new RequestError(401, "Your session has expired. Sign in again.")
  }
  return session.user
}

async function createUserSession(userId, response) {
  const token = randomBytes(32).toString("hex")
  const expiresAt = new Date(Date.now() + sessionLifetimeMs)
  await prisma.userSession.create({
    data: {
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt,
    },
  })
  setSessionCookie(response, token, Math.floor(sessionLifetimeMs / 1000))
}

function requireJsonRequest(request) {
  if (!request.headers["content-type"]?.includes("application/json")) {
    throw new RequestError(415, "Content-Type must be application/json.")
  }
}

async function handleAuth(request, response, url) {
  if (url.pathname === "/api/auth/me") {
    if (request.method !== "GET") {
      response.setHeader("allow", "GET")
      throw new RequestError(405, "Method not allowed.")
    }
    if (!process.env.DATABASE_URL) {
      throw new RequestError(
        503,
        "Database is not configured. Set DATABASE_URL in app/.env and restart the API.",
      )
    }
    await prisma.$connect()
    sendJson(response, 200, await getAuthenticatedUser(request, response))
    return
  }

  if (!["POST", "DELETE"].includes(request.method)) {
    response.setHeader("allow", "POST, DELETE")
    throw new RequestError(405, "Method not allowed.")
  }
  requireJsonRequest(request)
  if (!process.env.DATABASE_URL) {
    throw new RequestError(
      503,
      "Database is not configured. Set DATABASE_URL in app/.env and restart the API.",
    )
  }

  await prisma.$connect()

  if (url.pathname === "/api/auth/register") {
    const body = await readJsonBody(request)
    const email = requireEmail(body.email)
    const password = requirePassword(body.password)

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      throw new RequestError(409, "An account with this email already exists.")
    }

    const user = await prisma.user.create({
      data: { email, passwordHash: hashPassword(password) },
      select: { id: true, email: true },
    })
    await createUserSession(user.id, response)
    sendJson(response, 201, user)
    return
  }

  if (url.pathname === "/api/auth/login") {
    const body = await readJsonBody(request)
    const email = requireEmail(body.email)
    const password = requirePassword(body.password)
    const lockedUntil = getLoginLockoutUntil(email)
    if (lockedUntil) throwLoginLockout(lockedUntil)

    const user = await prisma.user.findUnique({ where: { email } })
    if (!user || !verifyPassword(password, user.passwordHash)) {
      const newLockoutUntil = recordFailedLogin(email)
      if (newLockoutUntil) throwLoginLockout(newLockoutUntil)
      throw new RequestError(401, "Invalid email or password.")
    }
    loginAttempts.delete(email)
    await createUserSession(user.id, response)
    sendJson(response, 200, { id: user.id, email: user.email })
    return
  }

  if (url.pathname === "/api/auth/account" && request.method === "DELETE") {
    const body = await readJsonBody(request)
    const password = requirePassword(body.password)
    const user = await getAuthenticatedUser(request, response)
    const account = await prisma.user.findUnique({ where: { id: user.id } })
    if (!account || !verifyPassword(password, account.passwordHash)) {
      throw new RequestError(401, "Incorrect password.")
    }
    await prisma.user.delete({ where: { id: account.id } })
    clearSessionCookie(response)
    sendJson(response, 200, { deleted: true })
    return
  }

  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    const token = getSessionToken(request)
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      await prisma.userSession.deleteMany({
        where: { tokenHash: hashSessionToken(token) },
      })
    }
    clearSessionCookie(response)
    sendJson(response, 200, { loggedOut: true })
    return
  }

  throw new RequestError(404, "Not found.")
}

async function handleUserData(request, response, url) {
  if (!["GET", "PUT", "DELETE"].includes(request.method)) {
    response.setHeader("allow", "GET, PUT, DELETE")
    throw new RequestError(405, "Method not allowed.")
  }
  if (!process.env.DATABASE_URL) {
    throw new RequestError(
      503,
      "Database is not configured. Set DATABASE_URL in app/.env and restart the API.",
    )
  }
  if (request.method !== "GET") requireJsonRequest(request)
  await prisma.$connect()
  const user = await getAuthenticatedUser(request, response)

  if (url.pathname === "/api/survey") {
    if (request.method === "GET") {
      const [saved, savedInterests] = await Promise.all([
        prisma.userInputInfo.findUnique({ where: { userId: user.id } }),
        prisma.userSurveyInterest.findMany({
          where: { userId: user.id },
          orderBy: { interest: "asc" },
          select: { interest: true },
        }),
      ])
      if (!saved?.degreeGoal) {
        sendJson(response, 200, null)
        return
      }
      sendJson(response, 200, {
        version: 1,
        completed: true,
        degreeGoal: saved.degreeGoal,
        ...(saved.hasDegree === null ? {} : { hasDegree: saved.hasDegree }),
        interests: savedInterests.map(({ interest }) => interest),
        ...(saved.salaryRange
          ? { averageAnnualSalary: saved.salaryRange }
          : {}),
        ...(saved.plannedDegree ? { plannedDegree: saved.plannedDegree } : {}),
      })
      return
    }

    if (request.method === "DELETE") {
      await prisma.$transaction([
        prisma.userInputInfo.updateMany({
          where: { userId: user.id },
          data: {
            degreeGoal: null,
            hasDegree: null,
            plannedDegree: null,
            salaryRange: null,
          },
        }),
        prisma.userSurveyInterest.deleteMany({ where: { userId: user.id } }),
        prisma.courseSelection.deleteMany({ where: { userId: user.id } }),
      ])
      sendJson(response, 200, { deleted: true })
      return
    }

    const data = parseSurvey(await readJsonBody(request))
    const savedSurvey = await prisma.$transaction(async (transaction) => {
      const saved = await transaction.userInputInfo.upsert({
        where: { userId: user.id },
        update: {
          degreeGoal: data.degreeGoal,
          hasDegree: data.hasDegree,
          salaryRange: data.averageAnnualSalary,
          plannedDegree: data.plannedDegree,
        },
        create: {
          userId: user.id,
          degreeGoal: data.degreeGoal,
          hasDegree: data.hasDegree,
          salaryRange: data.averageAnnualSalary,
          plannedDegree: data.plannedDegree,
        },
      })
      await transaction.userSurveyInterest.deleteMany({
        where: { userId: user.id },
      })
      if (data.interests.length > 0) {
        await transaction.userSurveyInterest.createMany({
          data: data.interests.map((interest) => ({
            userId: user.id,
            interest,
          })),
        })
      }
      return saved
    })
    sendJson(response, 200, { id: savedSurvey.id })
    return
  }

  if (url.pathname === "/api/course-selection") {
    if (request.method === "GET") {
      const saved = await prisma.courseSelection.findUnique({
        where: { userId: user.id },
        include: { course: true },
      })
      sendJson(
        response,
        200,
        saved
          ? {
              version: 1,
              value: saved.course.value,
              name: saved.course.name,
              category: saved.course.category,
            }
          : null,
      )
      return
    }

    if (request.method === "DELETE") {
      await prisma.courseSelection.deleteMany({ where: { userId: user.id } })
      sendJson(response, 200, { deleted: true })
      return
    }

    const data = parseCourseSelection(await readJsonBody(request))
    const course = await prisma.course.findUnique({
      where: { value: data.value },
      select: { id: true },
    })
    if (!course) {
      throw new RequestError(404, "Course not found. Run npm run db:seed.")
    }
    await prisma.courseSelection.upsert({
      where: { userId: user.id },
      update: { courseId: course.id, selectedAt: new Date() },
      create: { userId: user.id, courseId: course.id },
    })
    sendJson(response, 200, { saved: true })
    return
  }

  if (url.pathname === "/api/degree-surveys") {
    if (request.method === "GET") {
      const saved = await prisma.userDegreeSurvey.findUnique({
        where: { userId: user.id },
        include: { classes: { orderBy: { id: "asc" } } },
      })
      sendJson(
        response,
        200,
        saved
          ? {
              version: 1,
              school: saved.school,
              degree: saved.degree,
              classes: saved.classes.map((classEntry) => ({
                name: classEntry.name,
                credits: Number(classEntry.credits),
                description: classEntry.description ?? "",
              })),
            }
          : null,
      )
      return
    }
    if (request.method === "DELETE") {
      await prisma.userDegreeSurvey.deleteMany({ where: { userId: user.id } })
      sendJson(response, 200, { deleted: true })
      return
    }

    const data = parseDegreeSurvey(await readJsonBody(request))
    await prisma.userDegreeSurvey.upsert({
      where: { userId: user.id },
      update: {
        school: data.school,
        degree: data.degree,
        classes: {
          deleteMany: {},
          create: data.classes.map(({ name, credits, description }) => ({
            name,
            credits,
            description: description || null,
          })),
        },
      },
      create: {
        userId: user.id,
        school: data.school,
        degree: data.degree,
        classes: {
          create: data.classes.map(({ name, credits, description }) => ({
            name,
            credits,
            description: description || null,
          })),
        },
      },
    })
    sendJson(response, 200, { saved: true })
    return
  }

  throw new RequestError(404, "Not found.")
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost")
  try {
    if (
      url.pathname === "/api/auth/login" ||
      url.pathname === "/api/auth/register" ||
      url.pathname === "/api/auth/account" ||
      url.pathname === "/api/auth/logout" ||
      url.pathname === "/api/auth/me"
    ) {
      await handleAuth(request, response, url)
      return
    }

    if (
      url.pathname === "/api/survey" ||
      url.pathname === "/api/course-selection" ||
      url.pathname === "/api/degree-surveys"
    ) {
      await handleUserData(request, response, url)
      return
    }
    throw new RequestError(404, "Not found.")
  } catch (error) {
    if (error instanceof RequestError) {
      sendJson(response, error.status, { error: error.message })
      return
    }
    console.error("Database or request operation failed:", error)
    if (url.pathname.startsWith("/api/auth/")) {
      sendJson(response, 503, {
        error:
          "Database unavailable or not migrated. Check DATABASE_URL and run npm run db:deploy.",
      })
      return
    }
    sendJson(response, 503, {
      error:
        "Database unavailable or not migrated. Check DATABASE_URL and run npm run db:deploy.",
    })
  }
})

server.on("error", (error) => {
  console.error("Degree survey API could not listen:", error)
  process.exitCode = 1
})

server.listen(port, "127.0.0.1", () => {
  console.log(`Degree survey API listening on http://127.0.0.1:${port}`)
  if (!process.env.DATABASE_URL) {
    console.error(
      "DATABASE_URL is not configured; account and data APIs will return 503."
    )
  }
})

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => {
      prisma.$disconnect().catch((error) => {
        console.error("Could not disconnect from SQL:", error)
      })
    })
  })
}
