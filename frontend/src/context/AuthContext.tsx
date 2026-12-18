import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { authApi } from "../api/auth";
import { errorMessage, isUnauthorized } from "../api/http";
import type { UserInfo, Session } from "../types";
interface AuthState {
  user: UserInfo | null;
  loading: boolean;
  error: string;
  setSession: (s: Session) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}
const AuthContext = createContext<AuthState | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const s = await authApi.me();
      setUser(s.user);
    } catch (e) {
      setUser(null);
      if (!isUnauthorized(e)) setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const expire = () => {
      setUser(null);
      setError("");
    };
    window.addEventListener("collabspace:session-expired", expire);
    return () =>
      window.removeEventListener("collabspace:session-expired", expire);
  }, [refresh]);
  const setSession = (s: Session) => {
    setUser(s.user);
    setError("");
  };
  const logout = async () => {
    await authApi.logout();
    setUser(null);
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
