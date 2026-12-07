import assert from "node:assert/strict"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { after, afterEach, before, beforeEach, describe, it } from "mocha"
import { createServer } from "vite"

const database = { survey: null, course: null, degree: null }
let React
let App
let ClassInformation
let CourseInformation
let Course_Selection
let DegreeSurvey
let Survey
let Auth
let vite

before(async () => {
  vite = await createServer({
    configFile: "./vite.config.ts",
    server: { middlewareMode: true },
    appType: "custom",
  })
  const [reactModule, appModule, classInfoModule, courseInfoModule, courseSelectionModule, degreeSurveyModule, surveyModule, authModule] =
    await Promise.all([
      import("react"),
      vite.ssrLoadModule("/src/App.tsx"),
      vite.ssrLoadModule("/../ClassInformation.tsx"),
      vite.ssrLoadModule("/../CourseInformation.tsx"),
      vite.ssrLoadModule("/../Course_Selection.tsx"),
      vite.ssrLoadModule("/../DegreeSurvey.tsx"),
      vite.ssrLoadModule("/../Survey.tsx"),
      vite.ssrLoadModule("/src/Auth.tsx"),
    ])
  React = reactModule.default
  App = appModule.default
  ClassInformation = classInfoModule.default
  CourseInformation = courseInfoModule.default
  Course_Selection = courseSelectionModule.default
  DegreeSurvey = degreeSurveyModule.default
  Survey = surveyModule.default
  Auth = authModule.default
})

after(async () => {
  await vite?.close()
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  window.history.replaceState(null, "", "/")
})

beforeEach(() => {
  database.survey = null
  database.course = null
  database.degree = null
  globalThis.fetch = async (url, options = {}) => {
    const path = String(url)
    const method = options.method ?? "GET"
    if (path === "/api/auth/me") {
      return apiResponse({ id: 1, email: "demo@courseexplorer.local" })
    }
    if (path === "/api/auth/login" || path === "/api/auth/register") {
      return apiResponse(
        { id: 1, email: "demo@courseexplorer.local" },
        path.endsWith("register") ? 201 : 200
      )
    }
    if (path === "/api/auth/logout" || path === "/api/auth/account") {
      return apiResponse({ loggedOut: true })
    }
    if (path === "/api/survey") {
      if (method === "GET") return apiResponse(database.survey)
      if (method === "PUT") {
        database.survey = JSON.parse(options.body)
        return apiResponse({ saved: true })
      }
      if (method === "DELETE") {
        database.survey = null
        database.course = null
        return apiResponse({ deleted: true })
      }
    }
    if (path === "/api/course-selection") {
      if (method === "GET") return apiResponse(database.course)
      if (method === "PUT") {
        database.course = JSON.parse(options.body)
        return apiResponse({ saved: true })
      }
      if (method === "DELETE") {
        database.course = null
        return apiResponse({ deleted: true })
      }
    }
    if (path === "/api/degree-surveys") {
      if (method === "GET") return apiResponse(database.degree)
      if (method === "PUT") {
        database.degree = JSON.parse(options.body)
        return apiResponse({ saved: true })
      }
      if (method === "DELETE") {
        database.degree = null
        return apiResponse({ deleted: true })
      }
    }
    return apiResponse({ error: "Not found." }, 404)
  }
})

function selectOption(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function chooseInterest(label) {
  fireEvent.click(screen.getByLabelText(label))
}

function apiResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
    text: async () => JSON.stringify(data),
  }
}

describe("Authentication", () => {
  it("authenticates with the database API", async () => {
    const originalFetch = globalThis.fetch
    let authenticatedUser
    const onAuthenticated = (user) => {
      authenticatedUser = user
    }
    globalThis.fetch = async (url, options) => {
      assert.equal(url, "/api/auth/login")
      assert.equal(options.method, "POST")
      assert.deepEqual(JSON.parse(options.body), {
        email: "student@example.com",
        password: "StrongPassword1!",
      })
      return apiResponse({ id: 8, email: "student@example.com" })
    }

    try {
      render(React.createElement(Auth, { onAuthenticated }))
      fireEvent.change(screen.getByLabelText("Email"), {
        target: { value: "student@example.com" },
      })
      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: "StrongPassword1!" },
      })
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }))

      await waitFor(() => {
        assert.deepEqual(authenticatedUser, {
          id: 8,
          email: "student@example.com",
        })
      })
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("creates an account through the database API", async () => {
    const originalFetch = globalThis.fetch
    let authenticatedUser
    globalThis.fetch = async (url, options) => {
      assert.equal(url, "/api/auth/register")
      assert.equal(options.method, "POST")
      assert.deepEqual(JSON.parse(options.body), {
        email: "student@example.com",
        password: "StrongPassword1!",
      })
      return apiResponse(
        { id: 11, email: "student@example.com" },
        201
      )
    }

    try {
      render(
        React.createElement(Auth, {
          onAuthenticated: (user) => {
            authenticatedUser = user
          },
        })
      )
      fireEvent.click(
        screen.getByRole("button", { name: "Need an account? Create one" })
      )
      fireEvent.change(screen.getByLabelText("Email"), {
        target: { value: "student@example.com" },
      })
      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: "StrongPassword1!" },
      })
      fireEvent.change(screen.getByLabelText("Confirm password"), {
        target: { value: "StrongPassword1!" },
      })
      fireEvent.click(screen.getByRole("button", { name: "Create account" }))

      await waitFor(() => {
        assert.deepEqual(authenticatedUser, {
          id: 11,
          email: "student@example.com",
        })
      })
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("reports invalid credentials from the login API", async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async () => ({
      ok: false,
      status: 401,
      text: async () =>
        JSON.stringify({ error: "Invalid email or password." }),
    })

    try {
      render(React.createElement(Auth, { onAuthenticated: () => {} }))
      fireEvent.change(screen.getByLabelText("Email"), {
        target: { value: "missing@example.com" },
      })
      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: "wrongpassword" },
      })
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }))

      assert.ok(await screen.findByRole("alert"))
      assert.ok(screen.getByText("Invalid email or password."))
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("shows the lockout message returned by the login API", async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async () =>
      apiResponse(
        {
          error:
            "Too many incorrect password attempts. Try again in 10 seconds.",
        },
        429
      )

    try {
      render(React.createElement(Auth, { onAuthenticated: () => {} }))
      fireEvent.change(screen.getByLabelText("Email"), {
        target: { value: "student@example.com" },
      })
      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: "wrongpassword" },
      })
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }))

      const alert = await screen.findByRole("alert")
      assert.equal(
        alert.textContent,
        "Too many incorrect password attempts. Try again in 10 seconds."
      )
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("validates matching passwords during account creation", async () => {
    render(React.createElement(Auth, { onAuthenticated: () => {} }))
    fireEvent.click(
      screen.getByRole("button", { name: "Need an account? Create one" })
    )
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "student@example.com" },
    })
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPassword1!" },
    })
    fireEvent.change(screen.getByLabelText("Confirm password"), {
      target: { value: "DifferentPassword1!" },
    })
    fireEvent.click(
      screen.getByRole("button", { name: "Create account" })
    )

    assert.ok(screen.getByText("Passwords do not match."))
  })
})

describe("Survey", () => {
  it("shows a salary range only for users with a degree and saves the answers to the database", async () => {
    render(React.createElement(Survey))
    await act(async () => {})

    selectOption("What is your degree goal?", "Choose or refine my major")
    assert.equal(
      screen.queryByRole("link", { name: "Continue to the degree survey" }),
      null
    )
    fireEvent.click(screen.getByLabelText("No"))
    assert.equal(
      screen.queryByRole("link", { name: "Continue to the degree survey" }),
      null
    )
    fireEvent.click(screen.getByLabelText("Yes"))
    assert.equal(
      screen.getByRole("link", { name: "Continue to the degree survey" }).getAttribute(
        "href"
      ),
      "#degree-survey"
    )
    chooseInterest("Software development")

    const salarySelect = screen.getByLabelText(
      "What is your average annual salary range?"
    )
    assert.ok(salarySelect)
    selectOption("What is your average annual salary range?", "$75,000-$99,999")

    fireEvent.click(
      screen.getByRole("button", { name: "Show my recommendations" })
    )

    await waitFor(() => {
      const saved = database.survey
      assert.equal(saved.hasDegree, true)
      assert.equal(saved.averageAnnualSalary, "$75,000-$99,999")
      assert.equal(saved.plannedDegree, undefined)
    })
    assert.ok(await screen.findByText("Survey complete"))

    cleanup()
    render(React.createElement(Survey))
    assert.ok(await screen.findByText("Survey complete"))
    assert.ok(screen.getByText("Average annual salary: $75,000-$99,999"))
  })

  it("asks graduate planners about degree type without asking salary when they have no degree", async () => {
    render(React.createElement(Survey))
    await act(async () => {})

    selectOption("What is your degree goal?", "Graduate planning")
    fireEvent.click(screen.getByLabelText("No"))
    chooseInterest("Software development")

    assert.equal(
      screen.queryByLabelText("What is your average annual salary range?"),
      null
    )
    selectOption(
      "What type of degree are you pursuing or planning?",
      "Master's degree"
    )

    fireEvent.click(
      screen.getByRole("button", { name: "Show my recommendations" })
    )

    await waitFor(() => {
      const saved = database.survey
      assert.equal(saved.hasDegree, false)
      assert.equal(saved.averageAnnualSalary, undefined)
      assert.equal(saved.plannedDegree, "Master's degree")
    })
    assert.ok(await screen.findByText("Survey complete"))
  })

  it("shows degree-type follow-up for certification interests", async () => {
    render(React.createElement(Survey))
    await act(async () => {})

    selectOption("What is your degree goal?", "Explore degree paths and career options")
    fireEvent.click(screen.getByLabelText("No"))
    chooseInterest("Certifications")

    assert.ok(
      screen.getByLabelText("What type of degree are you pursuing or planning?")
    )
    assert.equal(
      screen.queryByLabelText("What is your average annual salary range?"),
      null
    )
  })

  it("clears saved survey and course selections when reset", async () => {
    database.survey = {
      version: 1,
      completed: true,
      degreeGoal: "Explore degree paths and career options",
      hasDegree: false,
      interests: ["game development"],
    }
    database.course = {
      version: 1,
      value: "game-dev-fundamentals",
      name: "Game Development Fundamentals",
      category: "Development",
    }
    render(React.createElement(Survey))
    await screen.findByText("Survey complete")

    fireEvent.click(screen.getByRole("button", { name: "Reset" }))

    await waitFor(() => {
      assert.equal(database.survey, null)
      assert.equal(database.course, null)
    })
    assert.ok(
      screen.getByRole("button", { name: "Show my recommendations" })
    )
  })
})

describe("Course Selection", () => {
  it("filters courses and restores a selected course from the database", async () => {
    render(React.createElement(Course_Selection))
    await act(async () => {})

    fireEvent.change(screen.getByPlaceholderText("Type course name..."), {
      target: { value: "web" },
    })
    fireEvent.click(
      screen.getByRole("option", { name: /Modern Web Development/ })
    )

    await waitFor(() => {
      const saved = database.course
      assert.equal(saved.value, "web-dev-modern")
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    cleanup()
    render(React.createElement(Course_Selection))

    await waitFor(() => {
      assert.match(
        screen.getByText("Selected:").parentElement?.textContent ?? "",
        /Modern Web Development/
      )
    })
    assert.match(
      screen.getByText(/stored with your account/).textContent ??
        "",
      /restored when you return/
    )
  })

  it("filters by category and supports keyboard course selection", async () => {
    render(React.createElement(Course_Selection))
    await act(async () => {})

    fireEvent.change(screen.getAllByRole("combobox")[0], {
      target: { value: "Science" },
    })
    const search = screen.getByPlaceholderText("Type course name...")
    fireEvent.focus(search)
    fireEvent.keyDown(search, { key: "ArrowDown" })
    fireEvent.keyDown(search, { key: "Enter" })

    await waitFor(() => {
      const saved = database.course
      assert.equal(saved.value, "science-communication")
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  })
})

describe("Course Information", () => {
  it("shows prominent sample salary, credits, semesters, and class information link", async () => {
    database.course = {
      version: 1,
      value: "game-dev-fundamentals",
      name: "Game Development Fundamentals",
      category: "Development",
    }
    render(React.createElement(CourseInformation))

    assert.ok(await screen.findByText("Game Development Fundamentals"))
    const metricLabels = Array.from(
      document.querySelectorAll(".course-info-metric span"),
      (label) => label.textContent
    )
    assert.deepEqual(metricLabels, [
      "Sample annual salary",
      "Credits to complete",
      "Average semesters",
    ])
    assert.ok(screen.getByText("$76,000"))
    assert.ok(screen.getByText("Sample: 120"))
    assert.ok(screen.getByText("Sample: 8"))
    assert.equal(
      screen.getByRole("link", { name: "View Class Information" }).getAttribute(
        "href"
      ),
      "#class-information"
    )
  })

  it("identifies metrics that are not available for a selected course", async () => {
    database.course = {
      version: 1,
      value: "design-intro",
      name: "Intro to Product Design",
      category: "Design",
    }
    render(React.createElement(CourseInformation))

    assert.equal((await screen.findAllByText("Not provided")).length, 3)
  })
})

describe("Class Information", () => {
  it("shows selected course details and prerequisites from the database", async () => {
    database.course = {
      version: 1,
      value: "web-dev-modern",
      name: "Modern Web Development",
      category: "Development",
    }
    render(React.createElement(ClassInformation))

    assert.ok(await screen.findByRole("heading", { name: "Class information" }))
    assert.ok(await screen.findByRole("heading", { name: "Modern Web Development" }))
    assert.ok(screen.getByText("ITSC 3155"))
    assert.ok(screen.getByText("Accessible interfaces"))
    assert.ok(screen.getByText("General Programming Basics"))
  })

  it("shows a prompt to select a course when there is no saved selection", async () => {
    render(React.createElement(ClassInformation))

    assert.ok(
      await screen.findByRole("heading", {
        name: "Select a course to see its information",
      })
    )
    assert.equal(
      screen.getByRole("link", { name: "Go to Course Selection" }).getAttribute(
        "href"
      ),
      "#courses"
    )
  })
})

describe("Application navigation", () => {
  it("opens Course Selection after the survey is submitted", async () => {
    window.location.hash = "#survey"
    render(React.createElement(App))
    await screen.findByLabelText("What is your degree goal?")

    selectOption("What is your degree goal?", "Explore degree paths and career options")
    fireEvent.click(screen.getByLabelText("No"))
    chooseInterest("Game development")
    fireEvent.click(
      screen.getByRole("button", { name: "Show my recommendations" })
    )

    await waitFor(() => {
      assert.ok(screen.getByRole("heading", { name: "Explore courses" }))
    })
    assert.ok(screen.getByText("Recommended for you"))
    assert.ok(await screen.findByText("Game Development Fundamentals"))
  })

  it("opens the degree survey from its conditional survey link", async () => {
    window.location.hash = "#survey"
    render(React.createElement(App))
    await screen.findByRole("link", { name: "Degree Survey" })

    assert.equal(
      screen.getByRole("link", { name: "Degree Survey" }).getAttribute("href"),
      "#degree-survey"
    )
    fireEvent.click(screen.getByLabelText("Yes"))
    fireEvent.click(
      screen.getByRole("link", { name: "Continue to the degree survey" })
    )

    await waitFor(() => {
      assert.ok(screen.getByRole("heading", { name: "Degree survey" }))
    })
    assert.ok(
      screen.getByRole("link", { name: "Back to the main survey" })
    )
  })

  it("opens the degree survey from the top navigation tab", async () => {
    window.location.hash = "#survey"
    render(React.createElement(App))
    await screen.findByRole("link", { name: "Degree Survey" })

    fireEvent.click(screen.getByRole("link", { name: "Degree Survey" }))

    await waitFor(() => {
      assert.ok(screen.getByRole("heading", { name: "Degree survey" }))
    })
  })

  it("opens the certification advisor from the top navigation tab", async () => {
    window.location.hash = "#survey"
    render(React.createElement(App))
    const advisorLink = await screen.findByRole("link", {
      name: "Certification Advisor",
    })

    fireEvent.click(advisorLink)

    await waitFor(() => {
      assert.ok(
        screen.getByRole("heading", { name: "Certification Advisor" })
      )
    })
    assert.equal(window.location.hash, "#certification-advisor")
  })

  it("saves school, degree, and repeatable class details", async () => {
    window.location.hash = "#degree-survey"
    const originalFetch = globalThis.fetch
    let requestUrl
    let requestOptions
    globalThis.fetch = async (url, options) => {
      if (url === "/api/auth/me") {
        return apiResponse({ id: 1, email: "student@example.com" })
      }
      if (url === "/api/degree-surveys" && !options?.method) {
        return apiResponse(database.degree)
      }
      if (url === "/api/degree-surveys" && options.method === "PUT") {
        requestUrl = url
        requestOptions = options
        database.degree = JSON.parse(options.body)
        return apiResponse({ saved: true })
      }
      return originalFetch(url, options)
    }

    try {
      render(React.createElement(App))
      await waitFor(() => {
        assert.equal(
          screen.getByRole("button", { name: "Save degree details" }).disabled,
          false
        )
      })
      fireEvent.change(screen.getByLabelText("What school did you attend?"), {
        target: { value: "Charlotte University" },
      })
      fireEvent.change(screen.getByLabelText("What degree have you earned?"), {
        target: { value: "Bachelor's degree" },
      })
      fireEvent.change(screen.getAllByLabelText("Class name")[0], {
        target: { value: "Intro to Programming" },
      })
      fireEvent.change(screen.getByLabelText("Credits earned"), {
        target: { value: "3" },
      })
      fireEvent.change(screen.getByLabelText("Class description"), {
        target: { value: "Programming fundamentals" },
      })
      fireEvent.click(screen.getByRole("button", { name: "Add another class" }))
      fireEvent.change(screen.getAllByLabelText("Class name")[1], {
        target: { value: "Data Structures" },
      })
      fireEvent.change(screen.getAllByLabelText("Credits earned")[1], {
        target: { value: "4" },
      })

      fireEvent.click(screen.getByRole("button", { name: "Save degree details" }))

      await waitFor(() => {
        assert.ok(screen.getByText("Saved to your account and the SQL database."))
      })
      assert.equal(requestUrl, "/api/degree-surveys")
      assert.equal(requestOptions.method, "PUT")
      assert.deepEqual(JSON.parse(requestOptions.body), {
        version: 1,
        school: "Charlotte University",
        degree: "Bachelor's degree",
        classes: [
          {
            name: "Intro to Programming",
            credits: 3,
            description: "Programming fundamentals",
          },
          { name: "Data Structures", credits: 4, description: "" },
        ],
      })

      cleanup()
      globalThis.fetch = originalFetch
      render(React.createElement(DegreeSurvey))
      await waitFor(() => {
        assert.equal(
          screen.getByLabelText("What school did you attend?").value,
          "Charlotte University"
        )
      })
      assert.equal(screen.getAllByLabelText("Class name").length, 2)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("surfaces database errors instead of claiming degree survey data was saved", async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async () => {
      throw new Error("Failed to fetch")
    }

    try {
      render(React.createElement(DegreeSurvey))
      await waitFor(() => {
        assert.equal(
          screen.getByRole("button", { name: "Save degree details" }).disabled,
          false
        )
      })
      fireEvent.change(screen.getByLabelText("What school did you attend?"), {
        target: { value: "Local University" },
      })
      fireEvent.change(screen.getByLabelText("What degree have you earned?"), {
        target: { value: "Associate degree" },
      })
      fireEvent.change(screen.getByLabelText("Class name"), {
        target: { value: "Writing" },
      })
      fireEvent.change(screen.getByLabelText("Credits earned"), {
        target: { value: "3" },
      })
      fireEvent.click(
        screen.getByRole("button", { name: "Save degree details" })
      )

      await waitFor(() => {
        assert.ok(screen.getByText("Database save failed: Failed to fetch"))
      })
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})
