import axios from "axios";
const api = axios.create({
  baseURL: window.location.hostname === "localhost" && window.location.port === "5173"
    ? "http://localhost:8000"
    : "",  // In production, nginx proxies /api/ to backend
});
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use((r) => r, (error) => {
  if (error.response?.status === 401) { localStorage.removeItem("token"); window.location.href = "/login"; }
  return Promise.reject(error);
});
export default api;
