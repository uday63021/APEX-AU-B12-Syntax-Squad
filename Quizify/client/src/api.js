function defaultApiUrl() {
  if (typeof window === "undefined") return "http://localhost:5050/api";

  const { protocol, hostname, port } = window.location;
  if (/^517\d+$/.test(port)) return `${protocol}//${hostname}:5050/api`;
  return `${protocol}//${hostname}${port ? `:${port}` : ""}/api`;
}

export const API_URL = (import.meta.env.VITE_API_URL || defaultApiUrl()).replace(/\/$/, "");
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_URL.replace(/\/api$/, "");

export function apiFetch(path, options = {}) {
  const endpoint = path.startsWith("/api/") ? path.slice(4) : path;
  return fetch(`${API_URL}${endpoint}`, {
    ...options,
    credentials: "include",
  });
}
