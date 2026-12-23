// FastAPI returns either a message or a list of validation errors.
export function apiError(error, fallback) {
  const detail = error.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map(item => {
      const field = item.loc?.at(-1);
      return field ? `${field}: ${item.msg}` : item.msg;
    }).join("; ");
  }
  return fallback;
}
