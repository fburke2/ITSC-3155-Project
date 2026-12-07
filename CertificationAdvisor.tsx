
import { useMemo, useState } from "react";
import "./CertificationAdvisor.css";

interface Certification {
  id: number;
  name: string;
  provider: string;
  field: string;
  cost: number;
  durationMonths: number;
  description: string;
  degreeKeywords: string[];
  careerKeywords: string[];
}

const certifications: Certification[] = [
  {
    id: 1,
    name: "AWS Certified Cloud Practitioner",
    provider: "Amazon Web Services",
    field: "Cloud Computing",
    cost: 100,
    durationMonths: 1,
    description: "Entry-level cloud certification covering AWS basics.",
    degreeKeywords: [
      "computer science",
      "cybersecurity",
      "information technology",
      "information systems",
      "software engineering",
      "data science"
    ],
    careerKeywords: [
      "cloud engineer",
      "cloud architect",
      "software engineer",
      "devops engineer",
      "it specialist",
      "cybersecurity analyst"
    ]
  },
  {
    id: 2,
    name: "Microsoft Azure Fundamentals",
    provider: "Microsoft",
    field: "Cloud Computing",
    cost: 99,
    durationMonths: 1,
    description: "Foundational Azure and cloud computing concepts.",
    degreeKeywords: [
      "computer science",
      "information technology",
      "information systems",
      "cybersecurity",
      "software engineering"
    ],
    careerKeywords: [
      "cloud engineer",
      "cloud architect",
      "system administrator",
      "devops engineer",
      "it specialist"
    ]
  },
  {
    id: 3,
    name: "CompTIA Security+",
    provider: "CompTIA",
    field: "Cybersecurity",
    cost: 404,
    durationMonths: 3,
    description: "Industry-recognized certification covering network security, threats, risk management, and security operations.",
    degreeKeywords: [
      "cybersecurity",
      "computer science",
      "information technology",
      "information systems",
      "network engineering"
    ],
    careerKeywords: [
      "cybersecurity analyst",
      "security analyst",
      "soc analyst",
      "security engineer",
      "penetration tester",
      "network engineer"
    ]
  },
  {
    id: 4,
    name: "Google Data Analytics Professional Certificate",
    provider: "Google",
    field: "Data Analytics",
    cost: 49,
    durationMonths: 6,
    description: "Develops skills in data analysis, spreadsheets, SQL, and data visualization.",
    degreeKeywords: [
      "data science",
      "computer science",
      "information systems",
      "business analytics",
      "statistics"
    ],
    careerKeywords: [
      "data analyst",
      "business analyst",
      "data scientist",
      "business intelligence analyst"
    ]
  },
  {
    id: 5,
    name: "Oracle Java Foundations",
    provider: "Oracle",
    field: "Software Development",
    cost: 245,
    durationMonths: 2,
    description: "Introduces Java programming fundamentals and object-oriented programming.",
    degreeKeywords: [
      "computer science",
      "software engineering",
      "information technology",
      "computer engineering"
    ],
    careerKeywords: [
      "software engineer",
      "software developer",
      "java developer",
      "backend developer"
    ]
  },
  {
    id: 6,
    name: "CompTIA Network+",
    provider: "CompTIA",
    field: "Networking",
    cost: 369,
    durationMonths: 3,
    description: "Covers networking fundamentals, network troubleshooting, infrastructure, and security.",
    degreeKeywords: [
      "cybersecurity",
      "computer science",
      "information technology",
      "network engineering",
      "information systems"
    ],
    careerKeywords: [
      "network engineer",
      "network administrator",
      "system administrator",
      "cybersecurity analyst",
      "it specialist"
    ]
  },
  {
    id: 7,
    name: "CompTIA CySA+",
    provider: "CompTIA",
    field: "Cybersecurity",
    cost: 404,
    durationMonths: 4,
    description: "Focuses on threat detection, vulnerability management, and security analytics.",
    degreeKeywords: [
      "cybersecurity",
      "computer science",
      "information technology",
      "information systems"
    ],
    careerKeywords: [
      "cybersecurity analyst",
      "soc analyst",
      "security analyst",
      "threat analyst",
      "security engineer"
    ]
  },
  {
    id: 8,
    name: "AWS Certified Solutions Architect - Associate",
    provider: "Amazon Web Services",
    field: "Cloud Computing",
    cost: 150,
    durationMonths: 4,
    description: "Validates the ability to design secure, reliable, and scalable cloud architectures.",
    degreeKeywords: [
      "computer science",
      "software engineering",
      "information technology",
      "information systems"
    ],
    careerKeywords: [
      "cloud architect",
      "cloud engineer",
      "solutions architect",
      "devops engineer"
    ]
  },
  {
    id: 9,
    name: "CompTIA PenTest+",
    provider: "CompTIA",
    field: "Cybersecurity",
    cost: 404,
    durationMonths: 5,
    description: "Covers penetration testing, vulnerability assessment, and ethical hacking techniques.",
    degreeKeywords: [
      "cybersecurity",
      "computer science",
      "information technology"
    ],
    careerKeywords: [
      "penetration tester",
      "ethical hacker",
      "security analyst",
      "security engineer",
      "red team"
    ]
  },
  {
    id: 10,
    name: "Google Cybersecurity Professional Certificate",
    provider: "Google",
    field: "Cybersecurity",
    cost: 49,
    durationMonths: 6,
    description: "Introduces cybersecurity concepts, Linux, SQL, Python, and security operations.",
    degreeKeywords: [
      "cybersecurity",
      "computer science",
      "information technology",
      "information systems"
    ],
    careerKeywords: [
      "cybersecurity analyst",
      "soc analyst",
      "security analyst",
      "information security specialist"
    ]
  }
];

// Normalize user input to make matching less sensitive
// to capitalization and extra spaces.
const normalize = (value: string) =>
  value.toLowerCase().trim().replace(/\s+/g, " ");

// Check whether the user's degree or career goal
// matches one of the certification keywords.
const matchesKeywords = (
  userInput: string,
  keywords: string[]
) => {
  const normalizedInput = normalize(userInput);

  if (!normalizedInput) return false;

  return keywords.some((keyword) => {
    const normalizedKeyword = normalize(keyword);

    return (
      normalizedInput.includes(normalizedKeyword) ||
      normalizedKeyword.includes(normalizedInput)
    );
  });
};

export default function CertificationAdvisor() {
  const [degree, setDegree] = useState("");
  const [careerGoal, setCareerGoal] = useState("");
  const [maxCost, setMaxCost] = useState(500);
  const [maxDuration, setMaxDuration] = useState(12);

  const [savedCerts, setSavedCerts] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem("savedCertifications");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Generate personalized recommendations based on
  // degree, career goal, budget, and completion time.
  const recommendations = useMemo(() => {
    const hasDegree = degree.trim() !== "";
    const hasCareerGoal = careerGoal.trim() !== "";

    return certifications
      .map((cert) => {
        const degreeMatch = matchesKeywords(
          degree,
          cert.degreeKeywords
        );

        const careerMatch = matchesKeywords(
          careerGoal,
          cert.careerKeywords
        );

        let score = 0;

        if (hasDegree && degreeMatch) score += 1;
        if (hasCareerGoal && careerMatch) score += 1;

        let reason = "";

        if (degreeMatch && careerMatch) {
          reason =
            "Strong match! This certification aligns with both your degree and career goal.";
        } else if (degreeMatch) {
          reason =
            "Recommended because it complements your academic background.";
        } else if (careerMatch) {
          reason =
            "Recommended because it supports your selected career path.";
        } else if (!hasDegree && !hasCareerGoal) {
          reason =
            "Explore this certification as a potential addition to your professional skills.";
        }

        return {
          ...cert,
          score,
          reason
        };
      })
      .filter((cert) => {
        const matchesDegree = matchesKeywords(
          degree,
          cert.degreeKeywords
        );

        const matchesCareer = matchesKeywords(
          careerGoal,
          cert.careerKeywords
        );

        const hasDegreeOrCareer = hasDegree || hasCareerGoal;

        const matchesProfile = !hasDegreeOrCareer ||
          (hasDegree && matchesDegree) ||
          (hasCareerGoal && matchesCareer);

        return (
          cert.cost <= maxCost &&
          cert.durationMonths <= maxDuration &&
          matchesProfile
        );
      })
      .sort((a, b) => b.score - a.score);
  }, [degree, careerGoal, maxCost, maxDuration]);

  // Save a certification to the user's saved goals.
  const saveCertification = (name: string) => {
    if (savedCerts.includes(name)) {
      return;
    }

    const updated = [...savedCerts, name];

    setSavedCerts(updated);

    try {
      localStorage.setItem(
        "savedCertifications",
        JSON.stringify(updated)
      );
    } catch {
      console.error("Unable to save certifications locally.");
    }
  };

  // Remove a certification from saved goals.
  const removeCertification = (name: string) => {
    const updated = savedCerts.filter(
      (cert) => cert !== name
    );

    setSavedCerts(updated);

    try {
      localStorage.setItem(
        "savedCertifications",
        JSON.stringify(updated)
      );
    } catch {
      console.error("Unable to update saved certifications.");
    }
  };

  return (
    <section className="certification-page">

      <header>
        <h1>Certification Advisor</h1>

        <p>
          Discover certifications that align with your
          education, career goals, budget, and professional interests.
        </p>
      </header>

      {/* USER INPUTS */}
      <div className="certification-form">

        <div className="form-field">
          <label>Degree or Major</label>

          <input
            type="text"
            value={degree}
            placeholder="Example: Computer Science"
            onChange={(e) => setDegree(e.target.value)}
          />
        </div>

        <div className="form-field">
          <label>Career Goal</label>

          <input
            type="text"
            value={careerGoal}
            placeholder="Example: Cybersecurity Analyst"
            onChange={(e) => setCareerGoal(e.target.value)}
          />
        </div>

        <div className="form-field">
          <label>Maximum Cost ($)</label>

          <input
            type="number"
            min="0"
            value={maxCost}
            onChange={(e) =>
              setMaxCost(
                Math.max(0, Number(e.target.value))
              )
            }
          />
        </div>

        <div className="form-field">
          <label>Maximum Completion Time (Months)</label>

          <input
            type="number"
            min="0"
            value={maxDuration}
            onChange={(e) =>
              setMaxDuration(
                Math.max(0, Number(e.target.value))
              )
            }
          />
        </div>

      </div>

      {/* RECOMMENDATIONS */}
      <section className="recommendations">

        <h2>Recommended Certifications</h2>

        {degree.trim() || careerGoal.trim() ? (
          <p>
            Showing certifications based on your selected
            degree and career interests.
          </p>
        ) : (
          <p>
            Enter a degree or career goal to receive
            personalized recommendations.
          </p>
        )}

        {recommendations.length === 0 ? (
          <p>
            No certifications match your current selections.
            Try adjusting your budget, completion time,
            degree, or career goal.
          </p>
        ) : (

          recommendations.map((cert) => (

            <div key={cert.id} className="cert-card">

              <h3>{cert.name}</h3>

              <p>
                <strong>Provider:</strong> {cert.provider}
              </p>

              <p>
                <strong>Field:</strong> {cert.field}
              </p>

              <p>
                <strong>Cost:</strong> ${cert.cost}
              </p>

              <p>
                <strong>Estimated Preparation Time:</strong>{" "}
                {cert.durationMonths} month(s)
              </p>

              <p>{cert.description}</p>

              <p>
                <strong>Why this certification?</strong>{" "}
                {cert.reason}
              </p>

              {cert.score === 2 && (
                <p>
                  <strong>Matches both your degree and career goal!</strong>
                </p>
              )}

              <button
                onClick={() => saveCertification(cert.name)}
                disabled={savedCerts.includes(cert.name)}
              >
                {savedCerts.includes(cert.name)
                  ? "Saved"
                  : "Save Goal"}
              </button>

            </div>

          ))

        )}

      </section>

      {/* SAVED CERTIFICATIONS */}
      <section className="saved-certifications">

        <h2>Saved Certification Goals</h2>

        {savedCerts.length === 0 ? (
          <p>No saved certifications.</p>
        ) : (

          <ul>
            {savedCerts.map((cert) => (

              <li key={cert}>
                {cert}

                <button
                  onClick={() => removeCertification(cert)}
                >
                  Remove
                </button>
              </li>

            ))}
          </ul>

        )}

      </section>

    </section>
  );
}
