import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useParams,
  useLocation,
} from "react-router-dom";
import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { useAuth } from "../context/AuthContext";
import {
  Button,
  Empty,
  LinkButton,
  Loading,
  Logo,
  Notice,
  ThemeToggle,
} from "../components/common/UI";
import type { Role } from "../types";
import { roleHome } from "../utils/format";

import { Login, Register, Verify } from "../pages/auth/AuthPages";
import WorkspaceLayout from "../layouts/WorkspaceLayout";
const PortfolioProject = lazy(() => import("../pages/shared/PortfolioProject"));
const Landing = lazy(() => import("../pages/shared/Landing"));
const Dashboard = lazy(() => import("../pages/shared/Dashboard"));
const Privacy = lazy(() => import("../pages/shared/Privacy"));
const discovery = () => import("../pages/freelancer/Discovery");
const Discovery = lazy(async () => ({
  default: (await discovery()).Discovery,
}));
const Matches = lazy(async () => ({ default: (await discovery()).Matches }));
const Proposals = lazy(() => import("../pages/freelancer/Proposals"));
const Applicants = lazy(() => import("../pages/client/Applicants"));
const Reviews = lazy(() => import("../pages/shared/Reviews"));

const projects = () => import("../pages/shared/Projects");
const MyProjects = lazy(async () => ({
  default: (await projects()).MyProjects,
}));
const ProjectEditor = lazy(async () => ({
  default: (await projects()).ProjectEditor,
}));
const ProjectDetails = lazy(async () => ({
  default: (await projects()).ProjectDetails,
}));
const Apply = lazy(async () => ({ default: (await projects()).Apply }));

const adminpages = () => import("../pages/admin/AdminPages");
const AdminDashboard = lazy(async () => ({
  default: (await adminpages()).AdminDashboard,
}));
const AdminUsers = lazy(async () => ({
  default: (await adminpages()).AdminUsers,
}));
const AdminProjects = lazy(async () => ({
  default: (await adminpages()).AdminProjects,
}));
const AdminSkills = lazy(async () => ({
  default: (await adminpages()).AdminSkills,
}));

const profiles = () => import("../pages/shared/Profile");
const MyProfile = lazy(async () => ({ default: (await profiles()).MyProfile }));
const Talent = lazy(async () => ({ default: (await profiles()).Talent }));
const PublicProfile = lazy(async () => ({
  default: (await profiles()).PublicProfile,
}));
const Messages = lazy(() => import("../pages/shared/Messages"));
const Workspace = lazy(() => import("../pages/shared/Workspace"));

function StatusPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="access">
      <div className="access-top">
        <Logo />
        <ThemeToggle />
      </div>
      <Empty
        title={title}
        description={description}
        action={<LinkButton to="/">Go home</LinkButton>}
      />
    </div>
  );
}

function Protected() {
  const { user, loading, error, refresh, signedOut } = useAuth();
  const { role } = useParams();

  const location = useLocation();
  const validRoles: Role[] = ["client", "freelancer", "admin"];
  if (!role || !validRoles.includes(role as Role)) {
    return (
      <StatusPage
        title="Page not found"
        description="This workspace does not exist."
      />
    );
  }

  if (loading) {
    return (
      <div className="access">
        <Loading />
      </div>
    );
  }
  if (!user && signedOut) {
    return <Navigate to="/" replace />;
  }
  if (!user && error) {
    return (
      <div className="access">
        <div className="access-top">
          <Logo />
          <ThemeToggle />
        </div>
        <section className="project">
          <Notice error={error} />
          <Button onClick={() => void refresh()}>Retry connection</Button>
          <LinkButton to="/login" outline>
            Sign in
          </LinkButton>
        </section>
      </div>
    );
  }

  if (!user)
    return (
      <Navigate
        to="/login"
        replace
        state={{ destination: location.pathname, search: location.search }}
      />
    );

  const userRoles = Array.isArray(user.role) ? user.role : [];
  if (!userRoles.includes(role as Role)) {
    return (
      <StatusPage
        title="Not allowed"
        description="Your account does not have access to this workspace."
      />
    );
  }

  return <Outlet />;
}

function RoleOnly({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { role } = useParams();
  return allow.includes(role as Role) ? (
    <>{children}</>
  ) : (
    <Empty
      title="Not allowed"
      description="This feature is not available in your current workspace."
      action={<LinkButton to={roleHome(role as Role)}>Dashboard</LinkButton>}
    />
  );
}

const market: Role[] = ["client", "freelancer"];

function ProjectIndex() {
  const { role } = useParams();
  return role === "admin" ? <AdminProjects /> : <MyProjects />;
}

function DashboardIndex() {
  const { role } = useParams();
  return role === "admin" ? <AdminDashboard /> : <Dashboard />;
}

export default function AppRoutes() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return (
    <Suspense
      fallback={
        <div className="access">
          <Loading />
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/showcase/:file" element={<PortfolioProject showcase />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify" element={<Verify />} />
        <Route path="/:role" element={<Protected />}>
          <Route element={<WorkspaceLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardIndex />} />
            <Route path="projects" element={<ProjectIndex />} />
            <Route
              path="projects/new"
              element={
                <RoleOnly allow={["client"]}>
                  <ProjectEditor />
                </RoleOnly>
              }
            />
            <Route
              path="projects/:id/edit"
              element={
                <RoleOnly allow={["client"]}>
                  <ProjectEditor />
                </RoleOnly>
              }
            />
            <Route
              path="projects/:id"
              element={
                <RoleOnly allow={market}>
                  <ProjectDetails />
                </RoleOnly>
              }
            />
            <Route
              path="projects/:id/apply"
              element={
                <RoleOnly allow={["freelancer"]}>
                  <Apply />
                </RoleOnly>
              }
            />
            <Route
              path="projects/:id/applicants"
              element={
                <RoleOnly allow={["client"]}>
                  <Applicants />
                </RoleOnly>
              }
            />
            <Route
              path="projects/:id/workspace"
              element={
                <RoleOnly allow={market}>
                  <Workspace />
                </RoleOnly>
              }
            />
            <Route
              path="discover"
              element={
                <RoleOnly allow={["freelancer"]}>
                  <Discovery />
                </RoleOnly>
              }
            />
            <Route
              path="matches"
              element={
                <RoleOnly allow={["freelancer"]}>
                  <Matches />
                </RoleOnly>
              }
            />
            <Route
              path="proposals"
              element={
                <RoleOnly allow={["freelancer"]}>
                  <Proposals />
                </RoleOnly>
              }
            />
            <Route
              path="talent"
              element={
                <RoleOnly allow={["client"]}>
                  <Talent />
                </RoleOnly>
              }
            />
            <Route
              path="talent/:id/portfolio/:item"
              element={
                <RoleOnly allow={["client"]}>
                  <PortfolioProject />
                </RoleOnly>
              }
            />
            <Route
              path="profile/portfolio/:item"
              element={
                <RoleOnly allow={market}>
                  <PortfolioProject />
                </RoleOnly>
              }
            />
            <Route
              path="talent/:id"
              element={
                <RoleOnly allow={["client"]}>
                  <PublicProfile />
                </RoleOnly>
              }
            />
            <Route
              path="profile"
              element={
                <RoleOnly allow={market}>
                  <MyProfile />
                </RoleOnly>
              }
            />
            <Route
              path="messages"
              element={
                <RoleOnly allow={market}>
                  <Messages />
                </RoleOnly>
              }
            />
            <Route
              path="messages/:id"
              element={
                <RoleOnly allow={market}>
                  <Messages />
                </RoleOnly>
              }
            />
            <Route
              path="reviews"
              element={
                <RoleOnly allow={market}>
                  <Reviews />
                </RoleOnly>
              }
            />
            <Route
              path="users"
              element={
                <RoleOnly allow={["admin"]}>
                  <AdminUsers />
                </RoleOnly>
              }
            />
            <Route
              path="skills"
              element={
                <RoleOnly allow={["admin"]}>
                  <AdminSkills />
                </RoleOnly>
              }
            />
            <Route
              path="*"
              element={
                <Empty
                  title="Page not found"
                  action={<LinkButton to=".">Dashboard</LinkButton>}
                />
              }
            />
          </Route>
        </Route>
        <Route
          path="*"
          element={
            <StatusPage
              title="Page not found"
              description="The requested page could not be found."
            />
          }
        />
      </Routes>
    </Suspense>
  );
}
