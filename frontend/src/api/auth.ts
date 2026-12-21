import { post, setAccessToken } from "./http";
import type { Role, UserInfo } from "../types";

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  role: Role;
}

export interface RegisterResponse {
  message?: string;
  verificationToken?: string;
  user?: Partial<UserInfo>;
}

export interface AuthSessionResponse {
  accessToken: string;
  user?: UserInfo;
}

export const authApi = {
  register: (body: RegisterPayload) =>
    post<RegisterResponse>("/auth/register", body),

  verifyEmail: (token: string) =>
    post<{ message?: string }>("/auth/verify-email", { token }),

  login: async (email: string, password: string) => {
    const res = await post<AuthSessionResponse>("/auth/login", {
      email,
      password,
    });
    if (res?.accessToken) setAccessToken(res.accessToken);
    return res;
  },

  refresh: async () => {
    const res = await post<AuthSessionResponse>("/auth/refresh");
    if (res?.accessToken) setAccessToken(res.accessToken);
    return res;
  },

  logout: async () => {
    try {
      await post<void>("/auth/logout");
    } finally {
      setAccessToken(null);
    }
  },
};