import axios from "axios";

// One Axios instance for the whole app.
// - baseURL comes from frontend/.env (VITE_API_URL), so only one place changes at deployment.
// - withCredentials: true makes the browser send and accept the HTTP-only login cookie
//   on requests to the API (a different port = a different "origin").
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 20000,
});

// Turn any failed request into a message we can show the user
export const getErrorMessage = (error, fallback = "Something went wrong. Please try again.") => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.request && !error.response) {
    return "Cannot reach the server. Check your connection and try again.";
  }
  return fallback;
};

// Show the backend's field errors ({ details: [{ field, message }] }) under the right inputs.
// Returns true if at least one field error was shown.
export const applyFieldErrors = (error, setError, fieldNames) => {
  const details = error?.response?.data?.details;
  if (!Array.isArray(details)) return false;

  let applied = false;
  for (const { field, message } of details) {
    if (fieldNames.includes(field)) {
      setError(field, { type: "server", message });
      applied = true;
    }
  }
  return applied;
};

export default api;
