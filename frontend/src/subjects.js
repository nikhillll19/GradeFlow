// Shared names must match the FastAPI schema and PostgreSQL columns.
export const SUBJECTS = [
  { key: "english", label: "English" },
  { key: "mathematics", label: "Mathematics" },
  { key: "science", label: "Science" },
  { key: "social_science", label: "Social Science" },
  { key: "marathi", label: "Marathi" },
];

export const emptyResult = {
  student_id: "",
  ...Object.fromEntries(SUBJECTS.map(subject => [subject.key, ""])),
};
