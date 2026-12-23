import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../App";
import api from "../api/axios";

const admin = { user_id: 1, username: "admin", role: "admin", full_name: "Admin" };
const student = { user_id: 7, username: "student", role: "student", full_name: "Test Student", roll_number: "101" };
const marks = { english: 80, mathematics: 90, science: 70, social_science: 60, marathi: 50 };
const saved = { ...marks, result_id: 42, student_id: 7, full_name: "Test Student", roll_number: "101", total_marks: 350, percentage: 70, status: "PASS" };
const originalAdapter = api.defaults.adapter;
const expiry = Math.floor(Date.now()/1000) + 3600;
const tokenFor = user => `e30.${btoa(JSON.stringify({ sub: String(user.user_id), role: user.role, exp: expiry }))}.fake-signature`;
const response = (config, data) => ({ config, data, status: 200, statusText: "OK", headers: {} });
let requests;
let records;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, "", "/");
  requests = [];
  records = [saved];
  api.defaults.adapter = async config => {
    const data = typeof config.data === "string" && config.data.startsWith("{") ? JSON.parse(config.data) : config.data;
    requests.push({ method: config.method, url: config.url, data, params: config.params, auth: config.headers.Authorization });
    const user = config.headers.Authorization === `Bearer ${tokenFor(admin)}` ? admin : student;
    if (config.url === "/login") {
      const name = new URLSearchParams(config.data).get("username");
      return response(config, { access_token: tokenFor(name === "admin" ? admin : student), token_type: "bearer" });
    }
    if (config.url === "/users/me") return response(config, user);
    if (config.url === "/students" && config.method === "get") return response(config, [student]);
    if (config.url === "/students" && config.method === "post") return response(config, { message: "Student registered successfully", user_id: 8 });
    if (config.url === "/results/me") return response(config, saved);
    if (config.url === "/results" && config.method === "get") return response(config, { results: records, total_records: records.length ? 11 : 0, total_pages: records.length ? 2 : 0 });
    if (config.url === "/results" && config.method === "post") {
      records = [saved];
      return response(config, saved);
    }
    if (config.url === "/results/7" && config.method === "put") {
      records = [{ ...records[0], ...data }];
      return response(config, records[0]);
    }
    if (config.url === "/results/7" && config.method === "delete") {
      records = [];
      return response(config, { message: "Deleted" });
    }
    throw Error("Unexpected API request: " + config.url);
  };
});

afterEach(() => {
  cleanup();
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
  localStorage.clear();
});

async function login(username) {
  render(<App />);
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: username } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "TestPassword123!" } });
  fireEvent.click(screen.getByRole("button", { name: "Login" }));
}

describe("Portal workflow and API contract", () => {
  it("logs in a student, renders the correct marks and protects admin pages", async () => {
    await login("student");
    await screen.findByRole("heading", { name: "Student Dashboard" });
    const table = await screen.findByRole("table");
    expect(within(table).getByText("Mathematics")).toBeTruthy();
    expect(within(table).getByText("Marathi")).toBeTruthy();
    expect(within(table).getByText("90")).toBeTruthy();
    expect(screen.getByText("70.00%")).toBeTruthy();
    expect(screen.getByText("PASS")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(requests.some(request => request.url === "/results/me" && request.auth?.startsWith("Bearer "))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Logout" }));
    await screen.findByRole("button", { name: "Login" });
    expect(localStorage.getItem("token")).toBeNull();
    cleanup();
    localStorage.setItem("token", tokenFor(student));
    window.history.replaceState({}, "", "/register");
    render(<App />);
    await screen.findByRole("heading", { name: "Student Dashboard" });
    expect(screen.queryByRole("heading", { name: "Student Registration" })).toBeNull();
  });

  it("admin uses server pagination, edits and deletes by student_id, and submits the correct subject names", async () => {
    await login("admin");
    await screen.findByRole("button", { name: "Edit" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(requests.some(r => r.url === "/results" && r.params?.page === 2)).toBe(true));
    await screen.findByRole("button", { name: "Edit" });
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Mathematics").value).toBe("90");
    fireEvent.change(screen.getByLabelText("Mathematics"), { target: { value: "95" } });
    fireEvent.click(screen.getByRole("button", { name: "Update Result" }));
    await screen.findByText("Result updated successfully!");
    expect(requests.find(r => r.method === "put")).toMatchObject({
      url: "/results/7", data: { ...marks, mathematics: 95 }
    });
    await screen.findByRole("button", { name: "Delete" });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await screen.findByText("Result deleted successfully!");
    await screen.findByText("No results found");
    expect(requests.find(r => r.method === "delete").url).toBe("/results/7");
    await waitFor(() => expect(screen.getByText("Page 1 of 1")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "+ Add Result" }));
    await screen.findByRole("option", { name: /Test Student/ });
    fireEvent.change(screen.getByLabelText("Student"), { target: { value: "7" } });
    for (const [label, value] of Object.entries({ English: 80, Mathematics: 90, Science: 70, "Social Science": 60, Marathi: 50 })) {
      fireEvent.change(screen.getByLabelText(label), { target: { value: String(value) } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Save Result" }));
    await screen.findByText("Result added successfully!");
    expect(requests.find(r => r.method === "post" && r.url === "/results").data).toEqual({ student_id: 7, ...marks });
  });

  it("allows the admin to register students without losing the admin session", async () => {
    await login("admin");
    await screen.findByRole("heading", { name: "Admin Dashboard" });
    fireEvent.click(screen.getByRole("link", { name: "Register Student" }));
    await screen.findByRole("heading", { name: "Student Registration" });
    for (const [label, value] of Object.entries({ "Full Name": "New Student", Username: "new_student", "Roll Number": "200", Password: "Password123!" })) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Register" }));
    await screen.findByRole("heading", { name: "Admin Dashboard" });
    expect(requests.find(r => r.method === "post" && r.url === "/students").auth).toContain("Bearer ");
    expect(localStorage.getItem("token")).not.toBeNull();
  });
});
