import axios from "axios";

export const TOKEN_STORAGE_KEY = "hotel_access_token";

const api = axios.create({
  baseURL:
    process.env.REACT_APP_API_URL || "http://127.0.0.1:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authApi = {
  login: (credentials) => api.post("/login", credentials),
  register: (details) => api.post("/register", details),
};

export default api;
