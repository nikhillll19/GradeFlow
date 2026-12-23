import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "../api/auth";
import { apiError } from "../api/errors";

function Login() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const user = await loginUser(username, password);

      if (user.role === "admin") {
        navigate("/admin", { replace: true });
      } else if (user.role === "student") {
        navigate("/student", { replace: true });
      } else {
        localStorage.removeItem("token");
        setError("Invalid user role");
      }
    } catch (err) {
      setError(apiError(err, "Unable to log in. Check that the backend is running."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">

        <div className="logo">🎓</div>

        <h2>Student Result Portal</h2>
        <p className="subtitle">Sign in to your account</p>

        {error && <div className="error">{error}</div>}

        <form onSubmit={handleLogin}>

          <label htmlFor="username">Username</label>

          <input
            id="username"
            autoComplete="username"
            type="text"
            placeholder="Enter username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />

          <label htmlFor="password">Password</label>

          <input
            id="password"
            autoComplete="current-password"
            type="password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button
            type="submit"
            className="btn primary full-width"
            disabled={loading}
          >
            {loading ? "Logging in..." : "Login"}
          </button>

        </form>

        <p className="auth-footer">
          Student accounts are created by the administrator.
        </p>

      </div>
    </div>
  );
}

export default Login;