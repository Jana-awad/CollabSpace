import axios, {
  AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import type { AuthSessionResponse } from "./auth";

export const http = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    (import.meta.env.DEV ? "http://localhost:5001/api" : "/api"),
  withCredentials: true,
  timeout: 15000,
});

let accessToken: string | null = null;
let refreshPromise: Promise<AuthSessionResponse> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

http.interceptors.request.use((config) => {
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Reuse the same refresh request if another request is already running.
export function refreshAuthSession(): Promise<AuthSessionResponse> {
  if (!refreshPromise) {
    refreshPromise = post<AuthSessionResponse>("/auth/refresh")
      .then((session) => {
        if (!session.accessToken) {
          throw new Error("Unable to restore the session.");
        }

        setAccessToken(session.accessToken);
        return session;
      })
      .catch((error) => {
        setAccessToken(null);
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

// Used by the Axios interceptor when an access token expires.
async function refreshAccessToken(): Promise<string | null> {
  try {
    const session = await refreshAuthSession();
    return session.accessToken;
  } catch {
    return null;
  }
}

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetryConfig | undefined;
    const url = String(original?.url || "");
    const isAuthRoute =
      url.startsWith("/auth/login") ||
      url.startsWith("/auth/register") ||
      url.startsWith("/auth/verify-email") ||
      url.startsWith("/auth/refresh") ||
      url.startsWith("/auth/logout");

    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !isAuthRoute
    ) {
      original._retry = true;
      const nextToken = await refreshAccessToken();
      if (nextToken) {
        original.headers.Authorization = `Bearer ${nextToken}`;
        return http(original);
      }
      window.dispatchEvent(new Event("collabspace:session-expired"));
    }

    return Promise.reject(error);
  },
);

type ApiErrorDetail = {
  field?: string;
  message?: string;
};

type ApiErrorBody = {
  code?: string;
  message?: string;
  details?: ApiErrorDetail[];
};

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const e = error as AxiosError<{
      message?: string;
      error?: string | ApiErrorBody;
      errors?: ApiErrorDetail[];
    }>;

    if (!e.response) {
      return "Cannot reach the server. Check your connection and backend configuration.";
    }

    const data = e.response.data;

    if (typeof data?.message === "string" && data.message.trim()) {
      return data.message;
    }

    if (Array.isArray(data?.errors) && data.errors.length > 0) {
      const joined = data.errors
        .map((x) => x.message)
        .filter((msg): msg is string => Boolean(msg))
        .join("; ");
      if (joined) return joined;
    }

    if (typeof data?.error === "string" && data.error.trim()) {
      return data.error;
    }

    if (data?.error && typeof data.error === "object") {
      if (Array.isArray(data.error.details) && data.error.details.length > 0) {
        const detailText = data.error.details
          .map((d) => (d.field ? `${d.field}: ${d.message ?? ""}` : d.message))
          .filter((msg): msg is string => Boolean(msg && msg.trim()))
          .join("; ");
        if (detailText) return detailText;
      }

      if (typeof data.error.message === "string" && data.error.message.trim()) {
        return data.error.message;
      }
    }

    return `Request failed (${e.response.status}).`;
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

export async function post<T>(
  path: string,
  body?: object,
  config?: Pick<AxiosRequestConfig, "timeout">,
) {
  return unwrap<T>((await http.post(path, body, config)).data);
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
