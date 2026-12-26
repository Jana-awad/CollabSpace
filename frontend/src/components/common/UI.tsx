import { type ReactNode, useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  LoaderCircle,
  Orbit,
  Inbox,
  Sun,
  Moon,
  Star,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { dateTime, label, safeUrl, fullName } from "../../utils/format";
import type { PublicUser, Skill } from "../../types";

export function Logo() {
  return (
    <Link className="logo" to="/" aria-label="CollabSpace home">
      <Orbit size={29} />
      Collab<span>Space</span>
    </Link>
  );
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={toggle}
      aria-label={
        theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
      }
      aria-pressed={theme === "dark"}
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
      <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
    </button>
  );
}

export function Heading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="heading">
      <div className="spread">
        <h1>{title}</h1>
        {action}
      </div>
      {description && <p>{description}</p>}
    </header>
  );
}

export function Button({
  children,
  onClick,
  disabled = false,
  expanded,
  variant = "primary",
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  expanded?: boolean;
  variant?: "primary" | "outline" | "danger";
  type?: "button" | "submit";
}) {
  return (
    <button
      aria-expanded={expanded}
      type={type}
      className={"button " + (variant === "primary" ? "" : variant)}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  to,
  children,
  outline = false,
}: {
  to: string;
  children: ReactNode;
  outline?: boolean;
}) {
  return (
    <Link className={"button " + (outline ? "outline" : "")} to={to}>
      {children}
    </Link>
  );
}

export function Notice({
  error,
  success,
}: {
  error?: string | null;
  success?: string | null;
}) {
  return (
    <>
      {error && (
        <div role="alert" className="notice error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div role="status" className="notice success">
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}
    </>
  );
}

export function Loading() {
  return (
    <div role="status" className="grid" aria-label="Loading">
      <div className="project skeleton">
        <div />
        <div />
        <div />
      </div>
      <div className="project skeleton">
        <div />
        <div />
        <div />
      </div>
    </div>
  );
}

export function Empty({
  title = "Nothing here yet",
  description,
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="project empty">
      <Inbox size={36} />
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function QueryView<T>({
  query,
  children,
}: {
  query: {
    data: T | null;
    loading: boolean;
    error: string | null;
    refresh: () => void;
  };
  children: (data: T) => ReactNode;
}) {
  if (query.loading) return <Loading />;
  if (query.error && query.data === null)
    return (
      <div className="project">
        <Notice error={query.error} />
        <Button variant="outline" onClick={query.refresh}>
          Retry
        </Button>
      </div>
    );
  return query.data !== null ? (
    <>
      {query.error && (
        <div className="spread">
          <Notice error={query.error} />
          <Button variant="outline" onClick={query.refresh}>
            Retry
          </Button>
        </div>
      )}
      {children(query.data)}
    </>
  ) : (
    <Empty />
  );
}

export function Badge({ status }: { status: string }) {
  return <span className={"status status-" + status}>{label(status)}</span>;
}

export function Tags({ skills }: { skills: Skill[] }) {
  return (
    <div className="tags">
      {skills.map((s) => (
        <span key={s.id}>{s.name}</span>
      ))}
    </div>
  );
}

export function Avatar({
  user,
}: {
  user?: Partial<
    Pick<PublicUser, "first_name" | "last_name" | "profile_image_url">
  > | null;
}) {
  const url = safeUrl(user?.profile_image_url);
  const [failed, setFailed] = useState<string>();
  const initials =
    `${user?.first_name?.trim()?.[0] ?? ""}${user?.last_name?.trim()?.[0] ?? ""}`.toUpperCase();

  return (
    <span
      className="avatar"
      role="img"
      aria-label={fullName(user as PublicUser | null)}
    >
      {url && failed !== url ? (
        <img src={url} alt="" onError={() => setFailed(url)} />
      ) : user ? (
        initials || "?"
      ) : (
        "?"
      )}
    </span>
  );
}

export function Countdown({
  deadline,
  status,
}: {
  deadline: string;
  status: string;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (status !== "open") return;
    let timer: number;
    const update = () => {
      clearTimeout(timer);
      const time = Date.now();
      setNow(time);
      const left = Date.parse(deadline) - time;
      if (left > 0) timer = window.setTimeout(update, left % 1000 || 1000);
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [deadline, status]);
  const left = Math.max(0, Math.ceil((Date.parse(deadline) - now) / 1000));
  const text =
    status !== "open" || !left
      ? "Applications closed"
      : `${Math.floor(left / 86400)}d ${Math.floor(left / 3600) % 24}h ${Math.floor(left / 60) % 60}m ${left % 60}s`;
  return (
    <span className="time" tabIndex={0}>
      <span className="deadline-tip" aria-hidden="true">
        {dateTime(deadline)}
      </span>
      <Clock size={15} />
      <span
        aria-label={
          status === "open" && left
            ? "Application deadline " + dateTime(deadline)
            : text
        }
      >
        {text}
      </span>
    </span>
  );
}

export function ScoreRing({
  score,
  illustrative = false,
}: {
  score: number | string;
  illustrative?: boolean;
}) {
  const reduce = useReducedMotion();
  const n = Number(score);
  if (
    score == null ||
    !String(score).trim() ||
    !Number.isFinite(n) ||
    n < 0 ||
    n > 100
  )
    return <small>Score unavailable</small>;
  return (
    <div
      className="ring"
      role="img"
      aria-label={`${illustrative ? "Illustrative" : "AI"} match score ${n} out of 100`}
    >
      <svg viewBox="0 0 100 100" fill="none" strokeWidth="7" aria-hidden="true">
        <circle cx="50" cy="50" r="44" stroke="var(--border)" />
        <motion.circle
          cx="50"
          cy="50"
          r="44"
          stroke="currentColor"
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: n / 100 }}
          transition={{ duration: reduce ? 0 : 0.85, ease: "easeOut" }}
        />
      </svg>
      <b>{+n.toFixed(1)}%</b>
    </div>
  );
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="stars" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star size={17} key={n} fill={n <= rating ? "currentColor" : "none"} />
      ))}
    </span>
  );
}

export function Pagination({
  page,
  total,
  limit,
  setPage,
}: {
  page: number;
  total: number;
  limit: number;
  setPage: (n: number) => void;
}) {
  return (
    <div className="spread pagination">
      <Button
        variant="outline"
        disabled={page <= 1}
        onClick={() => setPage(page - 1)}
      >
        Previous
      </Button>
      <span>
        Page {page} of {Math.max(1, Math.ceil(total / limit))}
      </span>
      <Button
        variant="outline"
        disabled={page * limit >= total}
        onClick={() => setPage(page + 1)}
      >
        Next
      </Button>
    </div>
  );
}

export function Submit({
  busy,
  children,
}: {
  busy: boolean;
  children: ReactNode;
}) {
  return (
    <Button type="submit" disabled={busy}>
      {busy && <LoaderCircle size={16} className="spinning" />}
      {children}
    </Button>
  );
}
