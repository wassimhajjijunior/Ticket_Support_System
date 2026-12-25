import axios from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "/api",
  timeout: 15000,
});

// Add JWT token to every request automatically
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// An expired session inside the app returns to /login and comes back to the same page after.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      typeof window !== "undefined"
    ) {
      localStorage.removeItem("token");
      document.cookie = "token=; path=/; max-age=0; SameSite=Lax";
      const { pathname, search } = window.location;
      if (pathname === "/app" || pathname.startsWith("/app/")) {
        const from = encodeURIComponent(`${pathname}${search}`);
        window.location.assign(`/login?from=${from}`);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
