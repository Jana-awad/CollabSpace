import {
  NavLink,
  Outlet,
  useNavigate,
  useParams,
  useLocation,
  Link,
} from "react-router-dom";
import {
  LayoutGrid,
  Search,
  Folder,
  MessageCircle,
  User,
  Star,
  LogOut,
  Briefcase,
  Sparkles,
  Shield,
  Users,
  Layers,
} from "lucide-react";
import { profileApi } from "../api/profiles";
import { useQuery } from "../hooks/useQuery";
import { useAuth } from "../context/AuthContext";
import { useAction } from "../hooks/useAction";
import { Avatar, Logo, ThemeToggle, Notice } from "../components/common/UI";
import type { Role } from "../types";
import { fullName, label, roleHome } from "../utils/format";

export default function WorkspaceLayout() {
  const { role } = useParams<{ role: Role }>(),
    active = role!;
  const { user, logout } = useAuth();
  const nav = useNavigate();

  const action = useAction();
  const { pathname } = useLocation();
  const profile = useQuery(
    "workspace-profile-" + user?.id + "-" + user?.updated_at,
    (s) => profileApi.me(s),
    !!user,
  );
  if (!user) return null;
  const identity = profile.data ?? user;

  const allowedRoles = user.role;

  // Only allow navigation to roles owned by the current user.
  function switchWorkspace(nextRole: string) {
    const permittedRole = allowedRoles.find((role) => role === nextRole);

    if (!permittedRole) {
      action.setError("You do not have access to this workspace.");
      return;
    }

    action.setError("");
    nav(roleHome(permittedRole));
  }

  const links =
    active === "admin"
      ? [
          ["dashboard", "Dashboard", LayoutGrid],
          ["users", "Users", Users],
          ["projects", "Projects", Folder],
          ["skills", "Skills", Layers],
        ]
      : active === "client"
        ? [
            ["dashboard", "Overview", LayoutGrid],
            ["projects", "My projects", Folder],
            ["talent", "Find talent", Search],
            ["messages", "Messages", MessageCircle],
            ["reviews", "Reviews", Star],
            ["profile", "Profile", User],
          ]
        : [
            ["dashboard", "Overview", LayoutGrid],
            ["discover", "Discover projects", Search],
            ["matches", "AI matches", Sparkles],
            ["proposals", "My proposals", Briefcase],
            ["projects", "My projects", Folder],
            ["messages", "Messages", MessageCircle],
            ["reviews", "Reviews", Star],
            ["profile", "Profile", User],
          ];
  return (
    <div className="shell" data-workspace={active}>
      <a href="#workspace-content" className="skip">
        Skip navigation
      </a>
      <aside>
        <Logo />
        <div className="role">
          <label htmlFor="role-select">Workspace</label>
          <select
            id="role-select"
            value={active}
            disabled={allowedRoles.length <= 1}
            onChange={(e) => switchWorkspace(e.target.value)}
          >
            {allowedRoles.map((r) => (
              <option key={r} value={r}>
                {label(r)}
              </option>
            ))}
          </select>
        </div>
        <nav aria-label={active + " navigation"}>
          {links.map(([path, title, Icon]) => {
            const I = Icon as typeof LayoutGrid;
            return (
              <NavLink
                key={String(path)}
                to={`/${active}/${path}`}
                className={({ isActive }) => (isActive ? "selected" : "")}
              >
                <I size={18} />
                {String(title)}
              </NavLink>
            );
          })}
        </nav>
        <Notice error={action.error} />
        <button
          className="logout"
          disabled={action.busy}
          onClick={() =>
            void action.run(async () => {
              await logout();
              window.location.replace("/");
            })
          }
        >
          <LogOut size={18} />
          Sign out
        </button>
      </aside>
      <main>
        <div className="top">
          <span>
            {active === "admin" ? (
              <Shield size={18} />
            ) : (
              <Briefcase size={18} />
            )}{" "}
            {label(active)} workspace
          </span>
          <div className="top-actions">
            <ThemeToggle />
            {active === "admin" ? (
              <Avatar user={identity} />
            ) : (
              <Link
                className="person identity"
                to={"/" + active + "/profile"}
                aria-label="Your profile"
              >
                <Avatar user={identity} />
                <span className="top-name">{fullName(identity)}</span>
              </Link>
            )}
            {active === "admin" && (
              <span className="top-name">{fullName(identity)}</span>
            )}
          </div>
        </div>
        <div
          className="content"
          id="workspace-content"
          tabIndex={-1}
          key={
            pathname.startsWith("/" + active + "/messages")
              ? active + "-messages"
              : pathname
          }
        >
          <Outlet />
        </div>
      </main>
    </div>
  );
}
