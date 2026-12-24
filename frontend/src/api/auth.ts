import { post, setAccessToken } from "./http";
import type { Challenge, Role } from "../types";

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  role: Role;
}

// User information returned by the backend.
export interface AuthSessionUser {
  accountId: number;
  profileId: number;
  email: string;
  fullName: string;
  roles: Role[];
  emailVerified: boolean;
}

export interface RegisterResponse {
  message?: string;
  user?: AuthSessionUser;
}

// Information returned after checking the password.
export interface LoginChallenge extends Challenge {
  requires_otp: boolean;
}

// A session is returned only after successful OTP verification.
export interface AuthSessionResponse {
  accessToken: string;
  user: AuthSessionUser;
}

export const authApi = {
  register: (body: RegisterPayload) =>
    post<RegisterResponse>("/auth/register", body),

  verifyEmail: (token: string) =>
    post<{ message?: string }>("/auth/verify-email", { token }),

  // Resend the registration verification email.
  resendVerification: (email: string) =>
    post<{ message: string }>("/auth/resend-verification", { email }),

  // Step 1: Check the password and request a login OTP.
  login: (email: string, password: string) =>
    post<LoginChallenge>("/auth/login", {
      email,
      password,
    }),

  // Step 2: Verify the OTP and receive an authenticated session.
  verifyLoginOtp: (challengeId: string, code: string) =>
    post<AuthSessionResponse>("/auth/login/verify", {
      challenge_id: challengeId,
      code,
    }),

  // Request another OTP for the current login challenge.
  resendLoginOtp: (challengeId: string) =>
    post<LoginChallenge>("/auth/login/resend", {
      challenge_id: challengeId,
    }),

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