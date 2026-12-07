import { useEffect, useRef, useState } from "react"
import "./app/src/ClassInformation.css"
import {
  readPersistedCourseSelection,
  type CourseSelectionData,
} from "./app/src/persistence"

type SelectedCourse = CourseSelectionData

interface CourseDetails {
  code: string
  type: string
  hours: number
  description: string
  topics: string[]
  format: string
  prerequisites: string
}

const COURSE_UPDATED_EVENT = "courseSelectionUpdated"

const courseDetailsByValue: Record<string, CourseDetails> = {
  "game-dev-fundamentals": {
    code: "ITSC 3688",
    type: "Major elective",
    hours: 3,
    description: "Learn the fundamentals of designing and building interactive games.",
    topics: ["Game mechanics", "Level design", "Interactive media"],
    format: "Lecture and project-based lab",
    prerequisites: "General Programming Basics",
  },
  "web-dev-modern": {
    code: "ITSC 3155",
    type: "Major core",
    hours: 3,
    description: "Build responsive web experiences with current frontend development practices.",
    topics: ["HTML and CSS", "JavaScript", "Accessible interfaces"],
    format: "Lecture and coding projects",
    prerequisites: "General Programming Basics",
  },
  "software-eng-foundations": {
    code: "ITSC 2214",
    type: "Major core",
    hours: 3,
    description: "Practice the planning, collaboration, and testing techniques used by software teams.",
    topics: ["Requirements", "Version control", "Testing and design"],
    format: "Seminars and team projects",
    prerequisites: "General Programming Basics",
  },
  "general-programming-basics": {
    code: "ITSC 1212",
    type: "Major core",
    hours: 3,
    description: "Develop a foundation in problem solving and writing reliable programs.",
    topics: ["Variables and control flow", "Functions", "Debugging"],
    format: "Lecture and programming exercises",
    prerequisites: "No prerequisites",
  },
  "science-communication": {
    code: "SCIE 1201",
    type: "General education",
    hours: 3,
    description: "Learn to explain scientific ideas clearly to technical and general audiences.",
    topics: ["Research communication", "Data storytelling", "Presentations"],
    format: "Seminars and presentations",
    prerequisites: "No prerequisites",
  },
  "english-literature-survey": {
    code: "ENGL 1101",
    type: "General education",
    hours: 3,
    description: "Explore major literary works, genres, and methods of critical reading.",
    topics: ["Close reading", "Literary history", "Written analysis"],
    format: "Discussion-based seminar",
    prerequisites: "No prerequisites",
  },
  "teaching-education-methods": {
    code: "ITSC 3720",
    type: "Major elective",
    hours: 3,
    description: "Examine practical approaches for planning instruction and supporting learners.",
    topics: ["Lesson planning", "Assessment", "Inclusive teaching"],
    format: "Workshop and applied activities",
    prerequisites: "General Programming Basics",
  },
}

export default function ClassInformation() {
  const [selectedCourse, setSelectedCourse] = useState<SelectedCourse | null>(
    null
  )
  const [isLoading, setIsLoading] = useState(true)
  const [persistenceError, setPersistenceError] = useState("")
  const selectionRevision = useRef(0)

  useEffect(() => {
    let active = true
    async function updateSelectedCourse() {
      const revision = selectionRevision.current
      try {
        const saved = await readPersistedCourseSelection()
        if (!active || revision !== selectionRevision.current) return
        setSelectedCourse(saved)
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

    function handleSelectionUpdated() {
      selectionRevision.current += 1
      setIsLoading(true)
      void updateSelectedCourse()
    }

    void updateSelectedCourse()
    window.addEventListener(COURSE_UPDATED_EVENT, handleSelectionUpdated)
    return () => {
      active = false
      window.removeEventListener(COURSE_UPDATED_EVENT, handleSelectionUpdated)
    }
  }, [])

  const details = selectedCourse
    ? courseDetailsByValue[selectedCourse.value]
    : undefined

  return (
    <section className="class-information-page" aria-labelledby="class-information-title">
      <header className="class-information-header">
        <span className="page-eyebrow">Selected course</span>
        <h1 id="class-information-title">Class information</h1>
        <p>Review the requirements and topics for the course you selected.</p>
      </header>

      {persistenceError ? (
        <section className="class-information-empty" aria-live="polite">
          <h2>Could not load your selected course</h2>
          <p role="alert">{persistenceError}</p>
        </section>
      ) : isLoading ? (
        <section className="class-information-empty" aria-live="polite">
          <h2>Loading your selected course...</h2>
        </section>
      ) : !selectedCourse || !details ? (
        <section className="class-information-empty" aria-live="polite">
          <h2>Select a course to see its information</h2>
          <p>Choose a course from Course Selection to view its hours, topics, format, and prerequisites.</p>
          <a href="#courses">Go to Course Selection</a>
        </section>
      ) : (
        <article className="selected-course-details">
          <header className="selected-course-header">
            <div>
              <span className="course-code">{details.code}</span>
              <h2>{selectedCourse.name}</h2>
              <p>{details.description}</p>
            </div>
            <a href="#courses">Change course</a>
          </header>

          <dl className="course-detail-summary">
            <div>
              <dt>Course type</dt>
              <dd>{details.type}</dd>
            </div>
            <div>
              <dt>Credit hours</dt>
              <dd>{details.hours} hours</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{selectedCourse.category}</dd>
            </div>
            <div>
              <dt>Format</dt>
              <dd>{details.format}</dd>
            </div>
          </dl>

          <section className="course-detail-section">
            <h3>What you will learn</h3>
            <ul>
              {details.topics.map((topic) => (
                <li key={topic}>{topic}</li>
              ))}
            </ul>
          </section>

          <section className="course-detail-section">
            <h3>Prerequisites</h3>
            <p>{details.prerequisites}</p>
          </section>
        </article>
      )}

      <p className="class-information-disclaimer">
        Course details are illustrative prototype data. Confirm official hours, prerequisites, and
        course requirements with your academic advisor.
      </p>
    </section>
  )
}
