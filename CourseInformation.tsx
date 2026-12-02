import { useEffect, useMemo, useRef, useState } from "react"
import "./app/src/CourseInformation.css"
import {
  readPersistedCourseSelection,
  type CourseSelectionData,
} from "./app/src/persistence"

interface CourseSelectionUpdatedDetail {
  data?: CourseSelectionData | null
}

interface CourseEstimate {
  value: string
  name: string
  credits?: number
  semesters?: number
  salary?: number
  currency: string
}

const COURSE_UPDATED_EVENT = "courseSelectionUpdated"
const NOT_PROVIDED = "Not provided"

const estimates: CourseEstimate[] = [
  {
    value: "game-dev-fundamentals",
    name: "Game Development Fundamentals",
    credits: 120,
    semesters: 8,
    salary: 76000,
    currency: "USD",
  },
  {
    value: "web-dev-modern",
    name: "Modern Web Development",
    credits: 120,
    semesters: 8,
    salary: 74000,
    currency: "USD",
  },
  {
    value: "software-eng-foundations",
    name: "Software Engineering Foundations",
    credits: 120,
    semesters: 8,
    salary: 82000,
    currency: "USD",
  },
  {
    value: "general-programming-basics",
    name: "General Programming Basics",
    credits: 120,
    semesters: 8,
    salary: 70000,
    currency: "USD",
  },
  {
    value: "science-communication",
    name: "Science Communication Essentials",
    credits: 120,
    semesters: 8,
    salary: 65000,
    currency: "USD",
  },
  {
    value: "english-literature-survey",
    name: "English Literature Survey",
    credits: 120,
    semesters: 8,
    salary: 58000,
    currency: "USD",
  },
  {
    value: "teaching-education-methods",
    name: "Teaching & Education Methods",
    credits: 120,
    semesters: 8,
    salary: 56000,
    currency: "USD",
  },
  { value: "design-intro", name: "Intro to Product Design", currency: "USD" },
  { value: "figma-foundations", name: "Figma Foundations", currency: "USD" },
  { value: "react-basics", name: "React Basics", currency: "USD" },
  {
    value: "typescript-essentials",
    name: "TypeScript Essentials",
    currency: "USD",
  },
  {
    value: "growth-marketing-101",
    name: "Growth Marketing 101",
    currency: "USD",
  },
]

function formatCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`
  }
}

export default function CourseInformation() {
  const [selection, setSelection] = useState<CourseSelectionData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [persistenceError, setPersistenceError] = useState("")
  const selectionRevision = useRef(0)

  const estimatesByValue = useMemo(
    () => new Map(estimates.map((estimate) => [estimate.value, estimate])),
    []
  )
  const estimate = selection
    ? estimatesByValue.get(selection.value)
    : undefined

  useEffect(() => {
    let active = true
    async function loadSelection() {
      const revision = selectionRevision.current
      try {
        const saved = await readPersistedCourseSelection()
        if (!active || revision !== selectionRevision.current) return
        setSelection(saved)
        setPersistenceError("")
      } catch (error) {
        if (!active || revision !== selectionRevision.current) return
        setPersistenceError(
          error instanceof Error
            ? error.message
            : "Could not load the saved course selection."
        )
      } finally {
        if (active && revision === selectionRevision.current) {
          setIsLoading(false)
        }
      }
    }

    function handleSelectionUpdated(event: Event) {
      const detail = (event as CustomEvent<CourseSelectionUpdatedDetail>).detail
      selectionRevision.current += 1
      if (detail?.data === null) {
        setSelection(null)
        setPersistenceError("")
        setIsLoading(false)
      } else if (
        detail?.data &&
        typeof detail.data.value === "string" &&
        typeof detail.data.name === "string" &&
        typeof detail.data.category === "string"
      ) {
        setSelection(detail.data)
        setPersistenceError("")
        setIsLoading(false)
      } else {
        void loadSelection()
      }
    }

    void loadSelection()
    window.addEventListener(COURSE_UPDATED_EVENT, handleSelectionUpdated)
    return () => {
      active = false
      window.removeEventListener(COURSE_UPDATED_EVENT, handleSelectionUpdated)
    }
  }, [])

  const metrics = [
    {
      label: "Sample annual salary",
      value:
        typeof estimate?.salary === "number"
          ? formatCurrency(estimate.salary, estimate.currency)
          : NOT_PROVIDED,
      featured: true,
    },
    {
      label: "Credits to complete",
      value:
        typeof estimate?.credits === "number"
          ? `Sample: ${estimate.credits}`
          : NOT_PROVIDED,
      featured: false,
    },
    {
      label: "Average semesters",
      value:
        typeof estimate?.semesters === "number"
          ? `Sample: ${estimate.semesters}`
          : NOT_PROVIDED,
      featured: false,
    },
  ]

  return (
    <section className="course-info-panel" aria-live="polite">
      <h2>Course information</h2>
      {persistenceError ? (
        <p role="alert" className="course-info-empty">
          Could not load course information: {persistenceError}
        </p>
      ) : isLoading ? (
        <p className="course-info-empty">Loading course information...</p>
      ) : !selection ? (
        <p className="course-info-empty">Select a course to see its details</p>
      ) : (
        <>
          <div className="course-info-summary">
            <strong>{selection.name || estimate?.name || NOT_PROVIDED}</strong>
            <span>Category: {selection.category || NOT_PROVIDED}</span>
            <span className="course-info-estimate-label">
              Illustrative program-path estimates
            </span>
          </div>

          <div className="course-info-metrics">
            {metrics.map((metric) => (
              <article
                className={`course-info-metric${metric.featured ? " course-info-metric-featured" : ""}`}
                key={metric.label}
              >
                <span>{metric.label}</span>
                <strong>{metric.value}</strong>
              </article>
            ))}
            <a className="course-info-class-link" href="#class-information">
              View Class Information
            </a>
          </div>

          <p className="course-info-disclaimer">
            Illustrative only for prototype program pathways tied to these
            sample course labels, not accredited degree requirements. Figures
            are not verified course requirements or salary averages. Actual
            credits, duration, and pay vary by school, degree, role, and
            location.
          </p>
        </>
      )}
    </section>
  )
}