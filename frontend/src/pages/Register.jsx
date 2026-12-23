import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerStudent } from "../api/auth";
import { apiError } from "../api/errors";

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    full_name: "",
    username: "",
    roll_number: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleRegister = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      await registerStudent(formData);

      navigate("/admin", { replace: true, state: { message: "Student registered successfully!" } });
    } catch (err) {
      setError(apiError(err, "Registration failed. Check your details."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">

        <div className="logo">🎓</div>

        <h2>Student Registration</h2>
        <p className="subtitle">Create an account for a Class 10 student</p>

        {error && <div className="error">{error}</div>}

        <form onSubmit={handleRegister}>

          <label htmlFor="full_name">Full Name</label>

          <input
            type="text"
            id="full_name"
            name="full_name"
            placeholder="Enter full name"
            minLength={2}
            maxLength={100}
            value={formData.full_name}
            onChange={handleChange}
            required
          />

          <label htmlFor="username">Username</label>

          <input
            type="text"
            id="username"
            name="username"
            placeholder="Enter username"
            minLength={3}
            maxLength={50}
            pattern="[a-zA-Z0-9_]+"
            autoComplete="off"
            value={formData.username}
            onChange={handleChange}
            required
          />

          <label htmlFor="roll_number">Roll Number</label>

          <input
            type="text"
            id="roll_number"
            name="roll_number"
            placeholder="Enter roll number"
            maxLength={20}
            value={formData.roll_number}
            onChange={handleChange}
            required
          />

          <label htmlFor="password">Password</label>

          <input
            type="password"
            id="password"
            name="password"
            placeholder="Create password"
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            value={formData.password}
            onChange={handleChange}
            required
          />

          <button
            type="submit"
            className="btn primary full-width"
            disabled={loading}
          >
            {loading ? "Registering..." : "Register"}
          </button>

        </form>

        <p className="auth-footer">
          <Link to="/admin">Back to admin dashboard</Link>
        </p>

      </div>
    </div>
  );
}

export default Register;