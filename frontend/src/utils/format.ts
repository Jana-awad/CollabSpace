import type { Project, PublicUser, Role } from "../types";
export const fullName = (
  u?: Pick<PublicUser, "first_name" | "last_name"> | null,
) =>
  u ? [u.first_name, u.last_name].filter(Boolean).join(" ") : "Unknown user";
export const money = (value: string | number, currency = "USD") => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(Number(value));
  } catch {
    return `${currency} ${value}`;
  }
};
export const dateTime = (date: string | null | undefined) =>
  date
    ? new Date(date).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
export const label = (s: string) =>
  s.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
export const applicationsOpen = (p: Project) =>
  p.status === "open" && Date.parse(p.application_deadline) > Date.now();
export const effectiveStatus = (p: Project) =>
  p.status === "open" && !applicationsOpen(p)
    ? "applications_closed"
    : p.status;
export const roleHome = (r: Role) => `/${r}/dashboard`;
export function safeUrl(v?: string | null) {
  try {
    if (!v) return undefined;
    const u = new URL(v);
    return ["https:", "http:"].includes(u.protocol) ? u.href : undefined;
  } catch {
    return undefined;
  }
}
export const toLocalDate = (s: string) => {
  const d = new Date(s);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
