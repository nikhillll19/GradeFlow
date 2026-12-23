import { Navigate } from "react-router-dom";
import { getCurrentUser } from "../api/auth";

function ProtectedRoute({ children, allowedRole }) {
  const user = getCurrentUser();

  // Check whether user is logged in
  if (!user) {
    return <Navigate to="/" replace />;
  }

  // Check whether user has the correct role
  if (user.role !== allowedRole) {
    if (user.role === "admin") {
      return <Navigate to="/admin" replace />;
    }

    if (user.role === "student") {
      return <Navigate to="/student" replace />;
    }

    return <Navigate to="/" replace />;
  }

  return children;
}

export default ProtectedRoute;