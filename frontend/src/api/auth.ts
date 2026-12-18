import { get, post, patch } from "./http";
import type { Challenge, Role, Session } from "../types";
export const authApi = {
  me: () => get<Session>("/auth/me"),
  register: (body: {
    first_name: string;
    last_name: string;
    email: string;
    password: string;
    role: Role[];
  }) => post<Challenge>("/auth/register", body),
  login: (email: string, password: string) =>
    post<Challenge>("/auth/login", { email, password }),
  verify: (challenge_id: string, code: string) =>
    post<Session>("/auth/verify-otp", { challenge_id, code }),
  resend: (challenge_id: string) =>
    post<Challenge>("/auth/resend-otp", { challenge_id }),
  logout: () => post<void>("/auth/logout"),
  updateRoles: (role: Role[]) => patch<Session>("/auth/roles", { role }),
};
