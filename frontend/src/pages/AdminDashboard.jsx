import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getAllResults, createResult, updateResult, deleteResult } from "../api/results";
import { getAllStudents, logoutUser } from "../api/auth";
import { apiError } from "../api/errors";
import { SUBJECTS, emptyResult } from "../subjects";

function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [results, setResults] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [filters, setFilters] = useState({ search: "", status: "" });
  const [refresh, setRefresh] = useState(0);
  const [formData, setFormData] = useState(emptyResult);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);
  const [listError, setListError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(location.state?.message || "");

  // Each page fetch is a separate API call. Ignore responses from old queries.
  useEffect(() => {
    let active = true;
    getAllResults(page, limit, filters.search, filters.status)
      .then(data => {
        if (!active) return;
        const pages = Math.max(1, data.total_pages);
        setTotalPages(pages);
        setTotalRecords(data.total_records);
        if (page > pages) {
          // For example, the last record on the last page was deleted.
          setPage(pages);
          return;
        }
        setResults(data.results);
        setListError("");
        setLoading(false);
      })
      .catch(err => {
        if (!active) return;
        setResults([]);
        setListError(apiError(err, "Failed to fetch student results."));
        setLoading(false);
      });
    return () => { active = false; };
  }, [page, limit, filters, refresh]);

  function reloadResults() {
    setLoading(true);
    setRefresh(old => old + 1);
  }

  function changePage(nextPage) {
    setLoading(true);
    setPage(nextPage);
  }

  function applyFilters(event) {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setFilters({ search: search.trim(), status });
  }

  function clearFilters() {
    setSearch("");
    setStatus("");
    setLoading(true);
    setPage(1);
    setFilters({ search: "", status: "" });
  }

  function handleChange(event) {
    setFormData(old => ({ ...old, [event.target.name]: event.target.value }));
  }

  async function handleAdd() {
    setShowForm(true);
    setEditingId(null);
    setFormData(emptyResult);
    setError("");
    setSuccess("");
    setStudents([]);
    setLoadingStudents(true);
    try {
      setStudents(await getAllStudents());
    } catch (err) {
      setError(apiError(err, "Unable to load registered students."));
    } finally {
      setLoadingStudents(false);
    }
  }

  function handleEdit(result) {
    setEditingId(result.student_id);
    setFormData({
      student_id: result.student_id,
      ...Object.fromEntries(SUBJECTS.map(subject => [subject.key, result[subject.key]])),
    });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const marks = Object.fromEntries(SUBJECTS.map(subject => [
      subject.key, Number(formData[subject.key]),
    ]));
    if (SUBJECTS.some(subject => formData[subject.key] === "") ||
        Object.values(marks).some(mark => !Number.isInteger(mark) || mark < 0 || mark > 100)) {
      setError("Enter whole-number marks between 0 and 100 for every subject.");
      return;
    }
    setSaving(true);
    try {
      if (editingId !== null) {
        await updateResult(editingId, marks);
        setSuccess("Result updated successfully!");
      } else {
        await createResult({ student_id: Number(formData.student_id), ...marks });
        setSuccess("Result added successfully!");
      }
      setShowForm(false);
      setFormData(emptyResult);
      setEditingId(null);
      reloadResults();
    } catch (err) {
      setError(apiError(err, "Failed to save result."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(result) {
    if (!window.confirm(`Delete the result for ${result.full_name}?`)) return;
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      await deleteResult(result.student_id);
      if (editingId === result.student_id) setShowForm(false);
      setSuccess("Result deleted successfully!");
      reloadResults();
    } catch (err) {
      setError(apiError(err, "Failed to delete result."));
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    logoutUser();
    navigate("/", { replace: true });
  }

  return (
    <div className="dashboard">
      <nav className="navbar">
        <h3>🎓 Student Result System</h3>
        <div className="button-group">
          <Link className="btn logout" to="/register">Register Student</Link>
          <button className="btn logout" onClick={handleLogout}>Logout</button>
        </div>
      </nav>

      <main className="dashboard-content">
        <h1>Admin Dashboard</h1>
        <p className="subtitle">Manage Class 10 student academic results</p>

        <div className="stats-grid">
          <div className="stat-card"><p>Matching Records</p><h2>{loading ? "…" : totalRecords}</h2></div>
          <div className="stat-card"><p>Current Page</p><h2>{page}</h2></div>
          <div className="stat-card"><p>Total Pages</p><h2>{loading ? "…" : totalPages}</h2></div>
        </div>

        {error && <div className="error" role="alert">{error}</div>}
        {success && <div className="success" role="status">{success}</div>}

        {showForm && (
          <div className="panel">
            <h2>{editingId !== null ? "Update Student Result" : "Add Student Result"}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div>
                  <label htmlFor="student_id">Student</label>
                  {editingId !== null ? (
                    <input id="student_id" value={formData.student_id} disabled />
                  ) : (
                    <select id="student_id" name="student_id" value={formData.student_id}
                      onChange={handleChange} required disabled={loadingStudents || saving}>
                      <option value="">{loadingStudents ? "Loading students…" : "Select registered student"}</option>
                      {students.map(student => (
                        <option key={student.user_id} value={student.user_id}>
                          {student.roll_number} — {student.full_name} (ID {student.user_id})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {SUBJECTS.map(subject => (
                  <div key={subject.key}>
                    <label htmlFor={subject.key}>{subject.label}</label>
                    <input id={subject.key} type="number" name={subject.key}
                      value={formData[subject.key]} onChange={handleChange}
                      min="0" max="100" step="1" required disabled={saving} />
                  </div>
                ))}
              </div>
              {editingId === null && !loadingStudents && students.length === 0 && (
                <p className="subtitle">No students available. <Link to="/register">Register a student</Link> or retry.</p>
              )}
              <div className="button-group">
                <button className="btn primary" type="submit" disabled={saving || loadingStudents || (editingId === null && !students.length)}>
                  {saving ? "Saving…" : editingId !== null ? "Update Result" : "Save Result"}
                </button>
                <button className="btn secondary" type="button" disabled={saving || loadingStudents} onClick={() => setShowForm(false)}>Cancel</button>
              </div>
            </form>
          </div>
        )}

        <div className="panel">
          <div className="panel-header">
            <h2>Student Results</h2>
            <button className="btn primary" onClick={handleAdd} disabled={saving || loadingStudents}>+ Add Result</button>
          </div>
          <form className="filter-bar" onSubmit={applyFilters}>
            <div>
              <label htmlFor="search">Search name or roll number</label>
              <input id="search" value={search} onChange={e => setSearch(e.target.value)} maxLength={100} placeholder="e.g. 101" />
            </div>
            <div>
              <label htmlFor="status">Result status</label>
              <select id="status" value={status} onChange={e => setStatus(e.target.value)}>
                <option value="">All</option><option value="PASS">Pass</option><option value="FAIL">Fail</option>
              </select>
            </div>
            <button className="btn primary" type="submit" disabled={saving}>Search</button>
            <button className="btn secondary" type="button" onClick={clearFilters} disabled={saving}>Clear</button>
          </form>

          {listError && <div className="error" role="alert">{listError} <button className="btn secondary" onClick={reloadResults}>Retry</button></div>}
          {loading ? (
            <p className="empty-state" role="status">Loading results...</p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead><tr>
                  <th>Student ID</th><th>Roll No.</th><th>Student Name</th>
                  {SUBJECTS.map(subject => <th key={subject.key}>{subject.label}</th>)}
                  <th>Total</th><th>Percentage</th><th>Status</th><th>Actions</th>
                </tr></thead>
                <tbody>
                  {results.length === 0 && !listError && <tr><td colSpan={12} className="empty-state">No results found</td></tr>}
                  {results.map(result => (
                    <tr key={result.result_id}>
                      <td>{result.student_id}</td><td>{result.roll_number}</td><td>{result.full_name}</td>
                      {SUBJECTS.map(subject => <td key={subject.key}>{result[subject.key]}</td>)}
                      <td>{result.total_marks}/500</td>
                      <td>{Number(result.percentage).toFixed(2)}%</td>
                      <td><span className={`status ${result.status === "PASS" ? "pass" : "fail"}`}>{result.status}</span></td>
                      <td><div className="button-group">
                        <button className="btn edit" onClick={() => handleEdit(result)} disabled={saving || loadingStudents}>Edit</button>
                        <button className="btn danger" onClick={() => handleDelete(result)} disabled={saving}>Delete</button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pagination">
            <label htmlFor="page-size">Rows per page</label>
            <select id="page-size" value={limit} onChange={e => {
              setLoading(true); setPage(1); setLimit(Number(e.target.value));
            }} disabled={loading || saving}>
              {[5, 10, 20, 50].map(size => <option key={size} value={size}>{size}</option>)}
            </select>
            <button className="btn secondary" disabled={page === 1 || loading || saving} onClick={() => changePage(page - 1)}>Previous</button>
            <span>Page {page} of {totalPages}</span>
            <button className="btn secondary" disabled={page >= totalPages || loading || saving} onClick={() => changePage(page + 1)}>Next</button>
          </div>
          {!loading && !listError && (
            <p className="record-count">Showing {totalRecords ? (page - 1) * limit + 1 : 0}–{Math.min(page * limit, totalRecords)} of {totalRecords} matching records</p>
          )}
        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;
