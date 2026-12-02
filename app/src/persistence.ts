export interface SurveyData {
  version: 1
  completed: true
  degreeGoal: string
  hasDegree?: boolean
  interests: string[]
  averageAnnualSalary?: string
  plannedDegree?: string
}

export interface CourseSelectionData {
  version: 1
  value: string
  name: string
  category: string
}

export interface DegreeSurveyData {
  version: 1
  school: string
  degree: string
  classes: Array<{
    name: string
    credits: number
    description: string
  }>
}

const API_BASE = "/api"

async function requestJson<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => null) as
      | { error?: string }
      | null
    throw new Error(body?.error ?? `Database request failed (${response.status})`)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function isSurveyData(value: unknown): value is SurveyData {
  if (!value || typeof value !== "object") return false
  const data = value as Partial<SurveyData>
  return (
    data.version === 1 &&
    data.completed === true &&
    typeof data.degreeGoal === "string" &&
    (data.hasDegree === undefined || typeof data.hasDegree === "boolean") &&
    Array.isArray(data.interests) &&
    data.interests.every((interest) => typeof interest === "string") &&
    (data.averageAnnualSalary === undefined ||
      typeof data.averageAnnualSalary === "string") &&
    (data.plannedDegree === undefined ||
      typeof data.plannedDegree === "string")
  )
}

function isCourseSelectionData(
  value: unknown
): value is CourseSelectionData {
  if (!value || typeof value !== "object") return false
  const data = value as Partial<CourseSelectionData>
  return (
    data.version === 1 &&
    typeof data.value === "string" &&
    typeof data.name === "string" &&
    typeof data.category === "string"
  )
}

function isDegreeSurveyData(value: unknown): value is DegreeSurveyData {
  if (!value || typeof value !== "object") return false
  const data = value as Partial<DegreeSurveyData>
  return (
    data.version === 1 &&
    typeof data.school === "string" &&
    typeof data.degree === "string" &&
    Array.isArray(data.classes) &&
    data.classes.every(
      (entry) =>
        entry !== null &&
        typeof entry === "object" &&
        typeof entry.name === "string" &&
        typeof entry.credits === "number" &&
        Number.isFinite(entry.credits) &&
        typeof entry.description === "string"
    )
  )
}

export async function readPersistedSurvey(): Promise<SurveyData | null> {
  const data = await requestJson<unknown>("/survey")
  return isSurveyData(data) ? data : null
}

export async function readPersistedDegreeSurvey(): Promise<DegreeSurveyData | null> {
  const data = await requestJson<unknown>("/degree-surveys")
  return isDegreeSurveyData(data) ? data : null
}

export async function readPersistedCourseSelection(): Promise<CourseSelectionData | null> {
  const data = await requestJson<unknown>("/course-selection")
  return isCourseSelectionData(data) ? data : null
}

export async function saveDegreeSurvey(data: DegreeSurveyData): Promise<void> {
  await requestJson("/degree-surveys", {
    method: "PUT",
    body: JSON.stringify(data),
  })
}

export async function saveSurvey(data: SurveyData): Promise<void> {
  await requestJson("/survey", {
    method: "PUT",
    body: JSON.stringify(data),
  })
}

export async function clearPersistedSurvey(): Promise<void> {
  await requestJson("/survey", { method: "DELETE" })
}

export async function clearPersistedDegreeSurvey(): Promise<void> {
  await requestJson("/degree-surveys", { method: "DELETE" })
}

export async function clearPersistedCourseSelection(): Promise<void> {
  await requestJson("/course-selection", { method: "DELETE" })
}

export async function saveCourseSelection(
  data: CourseSelectionData
): Promise<void> {
  await requestJson("/course-selection", {
    method: "PUT",
    body: JSON.stringify(data),
  })
}
