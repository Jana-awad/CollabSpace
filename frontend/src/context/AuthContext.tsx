import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { authApi, type AuthSessionUser } from "../api/auth";
import {
  errorMessage,
  getAccessToken,
  setAccessToken,
  isUnauthorized,
} from "../api/http";
import type { Role, UserInfo } from "../types";

// Support both authentication responses and profile updates.
export type SessionUpdate = {
  accessToken?: string;
  user?: AuthSessionUser | UserInfo;
};

interface AuthState {
  user: UserInfo | null;
  loading: boolean;
  error: string;
  signedOut: boolean;
  // allows the login page to receive the correctly normalized user.
  setSession: (s: SessionUpdate, fallbackEmail?: string) => UserInfo | null;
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
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];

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
  const token = s.accessToken ?? getAccessToken();

  if (!token) return null;

  const claims = decodeJwtPayload(token);

  if (!claims) return null;

  // JWT sub represents the profile ID, not the account ID.
  const profileId = Number(claims.sub);

  // The account ID comes from its own JWT claim.
  const accountId = Number(claims.accountId ?? claims.account_id);

  const tokenRoles = normalizeRoles(claims.roles ?? claims.role);

  // Reject incomplete or invalid session identity.
  if (
    !Number.isSafeInteger(profileId) ||
    profileId <= 0 ||
    !Number.isSafeInteger(accountId) ||
    accountId <= 0 ||
    tokenRoles.length === 0
  ) {
    return null;
  }

  const rawUser = s.user;

  // Profile updates already use the frontend UserInfo format.
  if (rawUser && "id" in rawUser) {
    if (rawUser.id !== profileId || rawUser.account_id !== accountId) {
      return null;
    }

    return {
      ...rawUser,
      role: tokenRoles,
    };
  }

  // Check that the authentication response matches the JWT identity.
  if (
    (rawUser?.profileId !== undefined && rawUser.profileId !== profileId) ||
    (rawUser?.accountId !== undefined && rawUser.accountId !== accountId)
  ) {
    return null;
  }

  // Normalize either roles or the older role field.
  const roles = normalizeRoles(rawUser?.roles ?? rawUser?.role ?? tokenRoles);

  // The response must not introduce roles absent from the JWT.
  if (
    roles.length !== tokenRoles.length ||
    roles.some((role) => !tokenRoles.includes(role))
  ) {
    return null;
  }

  const parsedName = splitFullName(
    rawUser?.fullName ??
      (typeof claims.fullName === "string" ? claims.fullName : undefined),
  );

  const now = new Date().toISOString();

  return {
    id: profileId,
    account_id: accountId,
    first_name: parsedName.firstName,
    last_name: parsedName.lastName,

    email:
      rawUser?.email ||
      (typeof claims.email === "string" ? claims.email : fallbackEmail),

    role: roles,
    is_verified: rawUser?.emailVerified ?? claims.emailVerified === true,

    // Full profile details are loaded separately.
    profile_image_url: null,
    bio: null,
    professional_title: null,
    years_of_experience: null,
    availability_status: null,
    created_at: now,
    updated_at: now,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const session = await authApi.refresh();

      const nextUser = buildUserFromSession(session);

      if (!nextUser) {
        throw new Error("Invalid session information.");
      }

      setUser(nextUser);
    } catch (error) {
      setAccessToken(null);
      setUser(null);

      // A missing session is normal when the visitor is signed out.
      if (!isUnauthorized(error)) {
        setError(errorMessage(error));
      }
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

  const setSession = (
    s: SessionUpdate,
    fallbackEmail?: string,
  ): UserInfo | null => {
    const nextUser = buildUserFromSession(s, fallbackEmail);

    // Do not establish a session if identity information is invalid.
    if (!nextUser) {
      setAccessToken(null);
      setUser(null);
      setError("Invalid session information. Please sign in again.");
      return null;
    }

    if (s.accessToken) {
      setAccessToken(s.accessToken);
    }

    setUser(nextUser);
    setError("");
    setSignedOut(false);
    return nextUser;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setSignedOut(true);
      setAccessToken(null);
      setUser(null);
      setError("");
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, error, signedOut, setSession, refresh, logout }}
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
