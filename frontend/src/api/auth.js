import api from "./axios";
import { jwtDecode } from "jwt-decode";

// Login user
export const loginUser = async (username, password) => {
  logoutUser();
  const formData = new URLSearchParams();

  formData.append("username", username);
  formData.append("password", password);

  const response = await api.post("/login", formData, {
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });

  const token = response.data.access_token;

  localStorage.setItem("token", token);
  try {
    // Get the role from the authenticated backend, not a locally edited value.
    const profile = await getUserProfile();
    if (!["admin", "student"].includes(profile.role)) {
      throw new Error("Invalid user role");
    }
    return profile;
  } catch (error) {
    logoutUser();
    throw error;
  }
};

// Register student
export const registerStudent = async (studentData) => {
  const response = await api.post("/students", studentData);

  return response.data;
};

// Get all students
export const getAllStudents = async () => {
  const response = await api.get("/students");

  return response.data;
};

// Get logged-in user profile
export const getUserProfile = async () => {
  const response = await api.get("/users/me");

  return response.data;
};

// Get current user from JWT
export const getCurrentUser = () => {
  const token = localStorage.getItem("token");

  if (!token) {
    return null;
  }

  try {
    const user = jwtDecode(token);

    if (!Number.isFinite(user.exp) || user.exp * 1000 <= Date.now() ||
        !["admin", "student"].includes(user.role)) {
      localStorage.removeItem("token");
      return null;
    }

    return {
      ...user,
      role: user.role?.trim().toLowerCase(),
    };

  } catch {
    localStorage.removeItem("token");
    return null;
  }
};

// Logout user
export const logoutUser = () => {
  localStorage.removeItem("token");
};