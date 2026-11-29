import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(response => response, error => {
  const sent = error.config?.headers?.Authorization;
  if (error.response?.status === 401 && sent && sent === `Bearer ${localStorage.getItem("token")}`) {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    window.location.replace("/login");
  }
  return Promise.reject(error);
});

export default API;
