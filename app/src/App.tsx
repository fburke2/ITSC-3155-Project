import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import Survey from "../../Survey"
import Course_Selection from "../../Course_Selection"
import CourseInformation from "../../CourseInformation"
import ClassInformation from "../../ClassInformation"
import DegreeSurvey from "../../DegreeSurvey"
import CertificationAdvisor from "../../CertificationAdvisor"
import Auth from "./Auth"
import "./App.css"

type AppPage =
  | "survey"
  | "courses"
  | "class-information"
  | "degree-survey"
  | "certification-advisor"

function getPageFromHash(): AppPage {
  if (window.location.hash === "#class-information") return "class-information"
  if (window.location.hash === "#degree-survey") return "degree-survey"
  if (window.location.hash === "#certification-advisor") return "certification-advisor"
  return window.location.hash === "#courses" ? "courses" : "survey"
}

function App() {
  const [page, setPage] = useState<AppPage>(getPageFromHash)
  const [deleteError, setDeleteError] = useState("")
  const [authError, setAuthError] = useState("")
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [showDelete, setShowDelete] = useState(false)
  const [deletePassword, setDeletePassword] = useState("")
  const [user, setUser] = useState<{ id: number; email: string } | null>(null)

  useEffect(() => {
    function handleHashChange() {
      setPage(getPageFromHash())
    }

    window.addEventListener("hashchange", handleHashChange)
    return () => window.removeEventListener("hashchange", handleHashChange)
  }, [])

  useEffect(() => {
    let active = true
    void fetch("/api/auth/me")
      .then(async (response) => {
        if (response.status === 401) return null
        const data: unknown = await response.json()
        if (!response.ok) {
          const message =
            data && typeof data === "object" && "error" in data
              ? data.error
              : null
          throw new Error(
            typeof message === "string"
              ? message
              : "Could not verify the current account."
          )
        }
        if (
          !data ||
          typeof data !== "object" ||
          !("id" in data) ||
          typeof data.id !== "number" ||
          !("email" in data) ||
          typeof data.email !== "string"
        ) {
          throw new Error("The authentication service returned an invalid response.")
        }
        return { id: data.id, email: data.email }
      })
      .then((authenticatedUser) => {
        if (active) setUser(authenticatedUser)
      })
      .catch((error: unknown) => {
        if (active) {
          setAuthError(
            error instanceof Error
              ? `Unable to verify your account: ${error.message}`
              : "Unable to verify your account."
          )
        }
      })
      .finally(() => {
        if (active) setIsCheckingSession(false)
      })

    return () => {
      active = false
    }
  }, [])

  function authenticate(authUser: { id: number; email: string }) {
    setAuthError("")
    setUser(authUser)
  }

  async function logout() {
    setAuthError("")
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      })
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        throw new Error(data?.error ?? "Could not sign out.")
      }
      setUser(null)
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? `Unable to sign out: ${error.message}`
          : "Unable to sign out."
      )
    }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setDeleteError("")

    try {
      const response = await fetch("/api/auth/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      })
      const data = await response.json()
      if (!response.ok) {
        setDeleteError(data.error ?? "Could not delete account.")
        return
      }
      setUser(null)
      setShowDelete(false)
      setDeletePassword("")
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? `Unable to reach the authentication service: ${error.message}`
          : "Unable to reach the authentication service."
      )
    }
  }

  if (isCheckingSession) {
    return (
      <main className="app-shell" aria-busy="true">
        <p>Checking your account...</p>
      </main>
    )
  }

  if (!user) {
    return <Auth onAuthenticated={authenticate} initialError={authError} />
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <a className="app-brand" href="#survey">
          Course Explorer
        </a>
        <nav className="app-navigation" aria-label="Main navigation">
          <a
            href="#survey"
            aria-current={page === "survey" ? "page" : undefined}
          >
            Survey
          </a>
          <a
            href="#courses"
            aria-current={page === "courses" ? "page" : undefined}
          >
            Course Selection
          </a>
          <a
            href="#degree-survey"
            aria-current={page === "degree-survey" ? "page" : undefined}
          >
            Degree Survey
          </a>
          <a
            href="#certification-advisor"
            aria-current={page === "certification-advisor" ? "page" : undefined}
          >
            Certification Advisor
          </a>
          <a
            href="#class-information"
            aria-current={page === "class-information" ? "page" : undefined}
          >
            Class Information
          </a>
        </nav>
        <div className="app-user-actions">
          <span>{user.email}</span>
          {authError ? <p role="alert">{authError}</p> : null}
          <button type="button" onClick={logout}>
            Sign out
          </button>
          <button type="button" onClick={() => setShowDelete(true)}>
            Delete account
          </button>
        </div>
      </header>

      {showDelete ? (
        <section className="delete-account-dialog" aria-labelledby="delete-account-title">
          <form onSubmit={deleteAccount}>
            <h2 id="delete-account-title">Delete account</h2>
            <p>
              Enter your password to permanently delete {user.email}.
            </p>
            <label htmlFor="delete-account-password">Password</label>
            <input
              id="delete-account-password"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              required
            />
            {deleteError ? <p className="delete-account-error" role="alert">{deleteError}</p> : null}
            <div className="delete-account-actions">
              <button type="submit">Delete permanently</button>
              <button type="button" onClick={() => {
                setShowDelete(false)
                setDeleteError("")
                setDeletePassword("")
              }}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <div className={`app-page app-page-${page}`}>
        {page === "survey" ? (
          <Survey
            onComplete={() => {
              window.location.hash = "courses"
            }}
          />
        ) : page === "courses" ? (
          <section className="course-page" aria-labelledby="course-page-title">
            <header className="course-page-header">
              <h1 id="course-page-title">Explore courses</h1>
              <p>
                Browse recommendations, filter the course list, and view
                illustrative program information.
              </p>
            </header>
            <Course_Selection />
            <CourseInformation />
          </section>
        ) : page === "degree-survey" ? (
          <DegreeSurvey />
        ) : page === "certification-advisor" ? (
          <CertificationAdvisor />
        ) : (
          <ClassInformation />
        )}
      </div>
    </main>
  )
}

export default App
