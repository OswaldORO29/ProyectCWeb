import axios from "axios";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "https://proyecto-idgs9-v1.onrender.com",
  headers: {
    "Content-Type": "application/json",
    "x-api-token":
      import.meta.env.VITE_API_APP_TOKEN ||
      "utr-idgs9-equipo-c2-3730ddaef71af73dc54ff8d9",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("utr_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    error.userMessage =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      "Error de conexión con el servidor.";
    return Promise.reject(error);
  }
);