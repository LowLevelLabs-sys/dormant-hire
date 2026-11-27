import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1/",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true, // needed to send cookies (including httpOnly) in cross-origin requests
  timeout: 10000,
});

export default api;