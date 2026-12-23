import api from "./axios";

// Get all results with pagination
export const getAllResults = async (page = 1, limit = 10, search = "", status = "") => {
  const response = await api.get("/results", {
    params: { page, limit, search, ...(status ? { status } : {}) },
  });

  return response.data;
};

// Get logged-in student's own result
export const getMyResult = async () => {
  const response = await api.get("/results/me");

  return response.data;
};

// Get a particular student's result
export const getStudentResult = async (studentId) => {
  const response = await api.get(`/students/${studentId}`);

  return response.data;
};

// Create student result
export const createResult = async (resultData) => {
  const response = await api.post("/results", resultData);

  return response.data;
};

// Update student result
export const updateResult = async (studentId, resultData) => {
  const response = await api.put(
    `/results/${studentId}`,
    resultData
  );

  return response.data;
};

// Delete student result
export const deleteResult = async (studentId) => {
  const response = await api.delete(
    `/results/${studentId}`
  );

  return response.data;
};