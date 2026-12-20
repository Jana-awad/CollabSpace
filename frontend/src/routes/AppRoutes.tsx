import { Navigate, Outlet, Route, Routes, useParams } from "react-router-dom";
import type { ReactNode } from "react";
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
import Landing from "../pages/shared/Landing";
import { Login, Register, Verify } from "../pages/auth/AuthPages";
import WorkspaceLayout from "../layouts/WorkspaceLayout";
import Dashboard from "../pages/shared/Dashboard";
import {
  MyProjects,
  ProjectEditor,
  ProjectDetails,
  Apply,
} from "../pages/shared/Projects";
import { Discovery, Matches } from "../pages/freelancer/Discovery";
import Proposals from "../pages/freelancer/Proposals";
import Applicants from "../pages/client/Applicants";
import { MyProfile, Talent, PublicProfile } from "../pages/shared/Profile";
import Messages from "../pages/shared/Messages";
import Workspace from "../pages/shared/Workspace";
import Reviews from "../pages/shared/Reviews";
import {
  AdminDashboard,
  AdminUsers,
  AdminProjects,
  AdminSkills,
} from "../pages/admin/AdminPages";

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
  const { user, loading, error, refresh } = useAuth();
  const { role } = useParams();

  if (loading) {
    return (
      <div className="access">
        <Loading />
      </div>
    );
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

  if (!user) return <Navigate to="/login" replace />;

  const validRoles: Role[] = ["client", "freelancer", "admin"];
  if (!role || !validRoles.includes(role as Role)) {
    return (
      <StatusPage
        title="Page not found"
        description="This workspace does not exist."
      />
    );
  }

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
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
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
  );
}