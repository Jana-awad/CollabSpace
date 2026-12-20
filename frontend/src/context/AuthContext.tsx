import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { authApi, type AuthSessionResponse } from "../api/auth";
import { errorMessage, getAccessToken, setAccessToken } from "../api/http";
import type { Role, UserInfo } from "../types";

export type SessionUpdate = Partial<AuthSessionResponse> & {
  user?: UserInfo;
};

interface AuthState {
  user: UserInfo | null;
  loading: boolean;
  error: string;
  setSession: (s: SessionUpdate, fallbackEmail?: string) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(normalized)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function normalizeRoles(raw: unknown): Role[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? [raw]
      : [];

  const valid = list.filter(
    (r): r is Role => r === "client" || r === "freelancer" || r === "admin",
  );

  return Array.from(new Set(valid));
}

function splitFullName(fullName?: string): {
  firstName: string;
  lastName: string;
} {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] ?? "",
    lastName: parts.slice(1).join(" "),
  };
}

function buildUserFromSession(
  s: SessionUpdate,
  fallbackEmail = "",
): UserInfo | null {
  if (s.user) {
    const rawUser = s.user as UserInfo & {
      roles?: unknown;
      fullName?: string;
      accountId?: number;
      emailVerified?: boolean;
    };

    const parsedName = splitFullName(rawUser.fullName);
    const firstName = rawUser.first_name || parsedName.firstName;
    const lastName = rawUser.last_name || parsedName.lastName;
    const accountId = rawUser.account_id ?? rawUser.accountId ?? 0;

    return {
      ...s.user,
      id: rawUser.id ?? accountId,
      account_id: accountId,
      first_name: firstName,
      last_name: lastName,
      email: rawUser.email || fallbackEmail,
      is_verified: rawUser.is_verified ?? rawUser.emailVerified ?? false,
      role: normalizeRoles(rawUser.role ?? rawUser.roles),
    };
  }

  const claims = s.accessToken ? decodeJwtPayload(s.accessToken) : null;
  const email =
    (typeof claims?.email === "string" && claims.email) || fallbackEmail;
  if (!email && !claims) return null;

  const roles = normalizeRoles(claims?.role ?? claims?.roles);
  const parsedClaimsName = splitFullName(
    typeof claims?.fullName === "string" ? claims.fullName : undefined,
  );
  const subId = Number(claims?.sub ?? claims?.id ?? 0);
  const accountId = Number(
    claims?.account_id ?? claims?.accountId ?? claims?.sub ?? 0,
  );
  const now = new Date().toISOString();

  return {
    id: subId,
    account_id: accountId,
    first_name:
      (typeof claims?.first_name === "string" && claims.first_name) ||
      parsedClaimsName.firstName,
    last_name:
      (typeof claims?.last_name === "string" && claims.last_name) ||
      parsedClaimsName.lastName,
    email,
    role: roles,
    profile_image_url: null,
    bio: null,
    professional_title: null,
    years_of_experience: null,
    availability_status: null,
    is_verified:
      typeof claims?.emailVerified === "boolean" ? claims.emailVerified : false,
    created_at: now,
    updated_at: now,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const s = await authApi.refresh();
      if (s?.accessToken) {
        setAccessToken(s.accessToken);
      }
      setUser(buildUserFromSession(s));
    } catch (e) {
      setAccessToken(null);
      setUser(null);
      if (getAccessToken()) setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const expire = () => {
      setAccessToken(null);
      setUser(null);
      setError("");
    };
    window.addEventListener("collabspace:session-expired", expire);
    return () =>
      window.removeEventListener("collabspace:session-expired", expire);
  }, [refresh]);

  const setSession = (s: SessionUpdate, fallbackEmail?: string) => {
    if (s.accessToken) setAccessToken(s.accessToken);
    setUser(buildUserFromSession(s, fallbackEmail));
    setError("");
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setAccessToken(null);
      setUser(null);
      setError("");
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, error, setSession, refresh, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error("AuthProvider missing");
  return c;
}