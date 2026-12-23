import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getMyResult } from "../api/results";
import { logoutUser } from "../api/auth";
import { SUBJECTS } from "../subjects";
import { apiError } from "../api/errors";

function StudentDashboard() {
  const navigate = useNavigate();

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const fetchResult = async () => {
      try {
        const data = await getMyResult();

        if (active) setResult(data);

      } catch (err) {
        if (!active) return;
        if (err.response?.status === 404) {
          setError("Your result has not been published yet.");
        } else {
          setError(apiError(err, "Unable to fetch your result."));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchResult();
    return () => { active = false; };
  }, []);

  const handleLogout = () => {
    logoutUser();
    navigate("/", { replace: true });
  };

  const subjects = SUBJECTS.map(subject => ({ name: subject.label, marks: result?.[subject.key] }));

  return (
    <div className="dashboard">

      <nav className="navbar">

        <h3>🎓 Student Result Portal</h3>

        <button className="btn logout" onClick={handleLogout}>
          Logout
        </button>

      </nav>

      <main className="dashboard-content student-content">

        <h1>Student Dashboard</h1>

        <p className="subtitle">
          View your academic performance
        </p>

        {loading && (
          <p className="empty-state">Loading your result...</p>
        )}

        {error && <div className="error">{error}</div>}

        {result && !loading && (
          <>

            <div className="panel">

              <div className="student-profile">

                <div className="avatar">👤</div>

                <div>
                  <h2>
                    {result.full_name ??
                      result.student_name ??
                      "Student"}
                  </h2>

                  <p>Roll Number: {result.roll_number ?? "-"}</p>

                  <p>Class: 10th</p>
                </div>

              </div>

              <div className="stats-grid">

                <div className="stat-card">
                  <p>Total Marks</p>
                  <h2>{result.total_marks}/500</h2>
                </div>

                <div className="stat-card">
                  <p>Percentage</p>
                  <h2>{Number(result.percentage).toFixed(2)}%</h2>
                </div>

                <div className="stat-card">
                  <p>Result Status</p>
                  <h2><span className={`status ${result.status === "PASS" ? "pass" : "fail"}`}>{result.status}</span></h2>
                </div>

              </div>

            </div>

            <div className="panel">

              <h2>Subject-wise Performance</h2>

              {subjects.map((subject) => (
                <div className="subject-row" key={subject.name}>

                  <div className="subject-info">

                    <span>{subject.name}</span>

                    <strong>{subject.marks}/100</strong>

                  </div>

                  <div className="progress-bar">

                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(0, Number(subject.marks) || 0)
                        )}%`,
                      }}
                    />

                  </div>

                </div>
              ))}

            </div>

            <div className="panel">

              <h2>Detailed Marksheet</h2>

              <div className="table-wrapper">

                <table>

                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Maximum Marks</th>
                      <th>Obtained Marks</th>
                    </tr>
                  </thead>

                  <tbody>

                    {subjects.map((subject) => (
                      <tr key={subject.name}>
                        <td>{subject.name}</td>
                        <td>100</td>
                        <td>{subject.marks}</td>
                      </tr>
                    ))}

                    <tr>
                      <td><strong>Total</strong></td>
                      <td><strong>500</strong></td>
                      <td>
                        <strong>{result.total_marks}</strong>
                      </td>
                    </tr>

                  </tbody>

                </table>

              </div>

              <button
                className="btn primary print-button"
                onClick={() => window.print()}
              >
                Print Marksheet
              </button>

            </div>

          </>
        )}

      </main>
    </div>
  );
}

export default StudentDashboard;