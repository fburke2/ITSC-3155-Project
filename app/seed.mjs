import "dotenv/config"
import { randomBytes, scryptSync } from "node:crypto"
import { PrismaClient } from "@prisma/client"

function hashPassword(password) {
  const salt = randomBytes(16).toString("base64")
  const derivedKey = scryptSync(password, salt, 64)
  return `scrypt$16384$8$1$${salt}$${derivedKey.toString("base64")}`
}

const prisma = new PrismaClient()

const courses = [
  {
    value: "game-dev-fundamentals",
    name: "Game Development Fundamentals",
    category: "Development",
  },
  {
    value: "web-dev-modern",
    name: "Modern Web Development",
    category: "Development",
  },
  {
    value: "software-eng-foundations",
    name: "Software Engineering Foundations",
    category: "Development",
  },
  {
    value: "general-programming-basics",
    name: "General Programming Basics",
    category: "Development",
  },
  {
    value: "science-communication",
    name: "Science Communication Essentials",
    category: "Science",
  },
  {
    value: "english-literature-survey",
    name: "English Literature Survey",
    category: "English",
  },
  {
    value: "teaching-education-methods",
    name: "Teaching & Education Methods",
    category: "Education",
  },
]

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.")
  }

  const email = (
    process.env.DEMO_USER_EMAIL ?? "demo@courseexplorer.local"
  ).toLowerCase()
  const password = process.env.DEMO_USER_PASSWORD ?? "Presentation1!"

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, passwordHash: hashPassword(password) },
  })

  for (const course of courses) {
    await prisma.course.upsert({
      where: { value: course.value },
      update: {},
      create: course,
    })
  }

  console.log(`Seeded presentation account: ${email}`)
}

main()
  .catch((error) => {
    console.error("Could not seed the presentation account:", error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
