import { useEffect, useReducer } from "react";
import type { Project } from "../types";

// Only countdown text needs a per-second tick. Refresh the surrounding view
// at the next closing time, including after a suspended browser tab resumes.
export function useDeadlines(projects: (Project | undefined)[] = []) {
  const [version, refresh] = useReducer((n) => n + 1, 0);
  const now = Date.now();
  const next = projects.reduce((earliest, p) => {
    if (p?.status !== "open") return earliest;
    const deadline = Date.parse(p.application_deadline);
    return deadline > now ? Math.min(deadline, earliest) : earliest;
  }, Infinity);
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(
      refresh,
      Math.min(2147483647, Math.max(0, next - Date.now() + 1)),
    );
    const resume = () => {
      if (Date.now() >= next) refresh();
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [next, version]);
}
