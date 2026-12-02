import { useState } from "react"
import type { FormEvent } from "react"
import "./Auth.css"

type AuthUser = { id: number; email: string }

type AuthProps = {
  onAuthenticated: (user: AuthUser) => void
  initialError?: string
}

export default function Auth({ onAuthenticated, initialError = "" }: AuthProps) {
  const [mode, setMode] = useState<"login" | "register">("login")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState(initialError)
  const [submitting, setSubmitting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")

    if (mode === "register" && password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    setSubmitting(true)
    try {
      const response = await fetch(
        mode === "login" ? "/api/auth/login" : "/api/auth/register",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        }
      )
      const responseText = await response.text()
      let data: { error?: string; id?: number; email?: string } = {}
      if (responseText) {
        try {
          data = JSON.parse(responseText)
        } catch {
          setError(
            `The authentication service returned an invalid response (${response.status}).`
          )
          return
        }
      }

      if (!response.ok) {
        setError(data.error ?? "Authentication failed.")
        return
      }
      if (typeof data.id !== "number" || typeof data.email !== "string") {
        setError("The authentication service returned an invalid response.")
        return
      }
      onAuthenticated({ id: data.id, email: data.email })
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? `Unable to reach the authentication service: ${requestError.message}`
          : "Unable to reach the authentication service."
      )
    } finally {
      setSubmitting(false)
    }
  }

  function switchMode(nextMode: "login" | "register") {
    setMode(nextMode)
    setError("")
    setPassword("")
    setConfirmPassword("")
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div>
          <p className="auth-kicker">Course Explorer</p>
          <h1 id="auth-title">{mode === "login" ? "Sign in" : "Create account"}</h1>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            name="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            maxLength={128}
            required
          />

          {mode === "register" ? (
            <>
              <label htmlFor="auth-confirm-password">Confirm password</label>
              <input
                id="auth-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                maxLength={128}
                required
              />
            </>
          ) : null}

          {error ? (
            <p className="auth-error" role="alert">
              {error}
            </p>
          ) : null}

          <button type="submit" disabled={submitting}>
            {submitting
              ? "Please wait..."
              : mode === "login"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>

        <button
          className="auth-switch"
          type="button"
          onClick={() => switchMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login"
            ? "Need an account? Create one"
            : "Already have an account? Sign in"}
        </button>

      </section>
    </main>
  )
}
