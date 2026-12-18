import axios, { AxiosError } from "axios";
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5001/api",
  withCredentials: true,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});
http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      !String(error.config?.url || "").startsWith("/auth/")
    )
      window.dispatchEvent(new Event("collabspace:session-expired"));
    return Promise.reject(error);
  },
);
export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const e = error as AxiosError<{
      message?: string;
      error?: string;
      errors?: { message: string }[];
    }>;
    if (!e.response)
      return "Cannot reach the server. Check your connection and backend configuration.";
    return (
      e.response.data?.message ||
      e.response.data?.errors?.map((x) => x.message).join("; ") ||
      e.response.data?.error ||
      `Request failed (${e.response.status}).`
    );
  }
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}
export const isUnauthorized = (e: unknown) =>
  axios.isAxiosError(e) && e.response?.status === 401;
type Envelope<T> = { data: T };
function unwrap<T>(body: T | Envelope<T>): T {
  return body && typeof body === "object" && "data" in body
    ? (body as Envelope<T>).data
    : (body as T);
}
export async function get<T>(
  path: string,
  params?: object,
  signal?: AbortSignal,
) {
  return unwrap<T>((await http.get(path, { params, signal })).data);
}
export async function post<T>(path: string, body?: object) {
  return unwrap<T>((await http.post(path, body)).data);
}
export async function patch<T>(path: string, body?: object) {
  return unwrap<T>((await http.patch(path, body)).data);
}
export async function put<T>(path: string, body?: object) {
  return unwrap<T>((await http.put(path, body)).data);
}
export async function remove(path: string) {
  await http.delete(path);
}
