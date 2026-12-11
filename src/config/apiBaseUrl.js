// Vercel forwards production requests to the backend at the same origin.
export const apiBaseUrl = import.meta.env.DEV
  ? import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:5000/api"
  : "/api";
