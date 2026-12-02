import { useEffect, useId, useState, type FormEvent } from "react"
import "./app/src/Survey.css"
import {
  readPersistedDegreeSurvey,
  saveDegreeSurvey,
} from "./app/src/persistence"

interface ClassEntry {
  id: number
  name: string
  credits: string
  description: string
}

export default function DegreeSurvey() {
  const schoolId = useId()
  const degreeId = useId()
  const [school, setSchool] = useState("")
  const [degree, setDegree] = useState("")
  const [classes, setClasses] = useState<ClassEntry[]>([
    { id: 1, name: "", credits: "", description: "" },
  ])
  const [nextClassId, setNextClassId] = useState(2)
  const [message, setMessage] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let active = true
    void readPersistedDegreeSurvey()
      .then((savedSurvey) => {
        if (!active || !savedSurvey) return
        setSchool(savedSurvey.school)
        setDegree(savedSurvey.degree)
        setClasses(
          savedSurvey.classes.map((classEntry, index) => ({
            ...classEntry,
            credits: String(classEntry.credits),
            id: index + 1,
          }))
        )
        setNextClassId(savedSurvey.classes.length + 1)
      })
      .catch((error: unknown) => {
        if (!active) return
        setErrorMessage(
          error instanceof Error
            ? `Could not load saved degree details: ${error.message}`
            : "Could not load saved degree details."
        )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  function updateClass(id: number, field: keyof Omit<ClassEntry, "id">, value: string) {
    setClasses((current) =>
      current.map((classEntry) =>
        classEntry.id === id ? { ...classEntry, [field]: value } : classEntry
      )
    )
    setMessage("")
    setErrorMessage("")
  }

  function addClass() {
    setClasses((current) => [
      ...current,
      { id: nextClassId, name: "", credits: "", description: "" },
    ])
    setNextClassId((current) => current + 1)
    setMessage("")
    setErrorMessage("")
  }

  function removeClass(id: number) {
    setClasses((current) => current.filter((classEntry) => classEntry.id !== id))
    setMessage("")
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const submission = {
      school: school.trim(),
      degree: degree.trim(),
      classes: classes.map(({ name, credits, description }) => ({
        name: name.trim(),
        credits: Number(credits),
        description: description.trim(),
      })),
    }

    setIsSaving(true)
    try {
      await saveDegreeSurvey({ version: 1, ...submission })
      setMessage("Saved to your account and the SQL database.")
      setErrorMessage("")
    } catch (error) {
      setMessage("")
      setErrorMessage(
        error instanceof Error
          ? `Database save failed: ${error.message}`
          : "Database save failed."
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="survey-panel" aria-labelledby="degree-survey-title">
      <header className="survey-header">
        <h1 id="degree-survey-title">Degree survey</h1>
        <p>Tell us about your school, degree, and completed classes.</p>
      </header>
      <form className="survey-form" onSubmit={handleSubmit}>
        <div className="survey-field">
          <label htmlFor={schoolId}>What school did you attend?</label>
          <input
            id={schoolId}
            required
            maxLength={255}
            value={school}
            onChange={(event) => {
              setSchool(event.target.value)
              setMessage("")
              setErrorMessage("")
            }}
          />
        </div>

        <div className="survey-field">
          <label htmlFor={degreeId}>What degree have you earned?</label>
          <input
            id={degreeId}
            required
            maxLength={255}
            value={degree}
            onChange={(event) => {
              setDegree(event.target.value)
              setMessage("")
              setErrorMessage("")
            }}
          />
        </div>

        <div className="degree-classes">
          <h2>Classes you have taken</h2>
          {classes.map((classEntry, index) => {
            const nameId = `degree-class-${classEntry.id}-name`
            const creditsId = `degree-class-${classEntry.id}-credits`
            const descriptionId = `degree-class-${classEntry.id}-description`

            return (
              <fieldset className="degree-class-entry" key={classEntry.id}>
                <legend>Class {index + 1}</legend>
                <div className="survey-field">
                  <label htmlFor={nameId}>Class name</label>
                  <input
                    id={nameId}
                    required
                    maxLength={255}
                    value={classEntry.name}
                    onChange={(event) =>
                      updateClass(classEntry.id, "name", event.target.value)
                    }
                  />
                </div>
                <div className="survey-field">
                  <label htmlFor={creditsId}>Credits earned</label>
                  <input
                    id={creditsId}
                    type="number"
                    min="0"
                    max="9999.9"
                    step="0.5"
                    required
                    value={classEntry.credits}
                    onChange={(event) =>
                      updateClass(classEntry.id, "credits", event.target.value)
                    }
                  />
                </div>
                <div className="survey-field">
                  <label htmlFor={descriptionId}>Class description</label>
                  <textarea
                    id={descriptionId}
                    rows={3}
                    maxLength={2000}
                    value={classEntry.description}
                    onChange={(event) =>
                      updateClass(
                        classEntry.id,
                        "description",
                        event.target.value
                      )
                    }
                  />
                </div>
                {classes.length > 1 ? (
                  <button
                    className="survey-secondary"
                    type="button"
                    onClick={() => removeClass(classEntry.id)}
                  >
                    Remove class
                  </button>
                ) : null}
              </fieldset>
            )
          })}
          <button className="survey-secondary" type="button" onClick={addClass}>
            Add another class
          </button>
        </div>

        <div className="survey-actions">
          <button
            className="survey-primary"
            type="submit"
            disabled={isLoading || isSaving}
          >
            {isLoading ? "Loading..." : isSaving ? "Saving..." : "Save degree details"}
          </button>
          <a className="survey-secondary survey-link-button" href="#survey">
            Back to the main survey
          </a>
        </div>
        <p className="survey-success" aria-live="polite">
          {message}
        </p>
        <p className={errorMessage.startsWith("SQL sync failed:") ? "survey-warning" : "survey-error"} aria-live="polite">
          {errorMessage}
        </p>
      </form>
    </section>
  )
}
