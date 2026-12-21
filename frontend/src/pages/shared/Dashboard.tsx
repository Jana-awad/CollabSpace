import { Orbit, Sparkles, Plus } from "lucide-react";
import { Navigate, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useQuery } from "../../hooks/useQuery";
import { projectsApi, proposalsApi, matchesApi } from "../../api/projects";
import {
  Heading,
  LinkButton,
  QueryView,
  Empty,
} from "../../components/common/UI";
import { ProjectCard } from "../../components/common/ProjectCard";
import type { Role } from "../../types";

export default function Dashboard() {
  const { role } = useParams<{ role: Role }>();
  const { user, loading } = useAuth();
  const active = role === "client" ? "client" : "freelancer";
  const canFetch = Boolean(user && user.is_verified);

  const q = useQuery(
    "dashboard-projects-" + active,
    (s) => projectsApi.mine(active, s),
    canFetch,
  );
  const proposals = useQuery(
    "dashboard-proposals",
    (s) => proposalsApi.mine(s),
    canFetch && active === "freelancer",
  );
  const matches = useQuery(
    "dashboard-matches",
    (s) => matchesApi.projects(s),
    canFetch && active === "freelancer",
  );

  if (loading) return null;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.is_verified) {
    return (
      <Navigate
        to={`/verify?email=${encodeURIComponent(user.email)}`}
        replace
      />
    );
  }

  return (
    <>
      <Heading
        title={`Welcome, ${user.first_name || ""}.`}
        description={
          active === "client"
            ? "Manage your projects and find the right collaborators."
            : "Find meaningful work and manage your collaborations."
        }
      />
      <div className="banner">
        <div>
          <span className="eyebrow">
            <Sparkles size={15} />{" "}
            {active === "client"
              ? "Your next collaboration"
              : "Find your orbit"}
          </span>
          <h2>
            {active === "client"
              ? "Make your next idea real."
              : "Work that fits who you are."}
          </h2>
          <p>
            {active === "client"
              ? "Publish a project and review applications when the deadline closes."
              : "Discover open projects and personalized recommendations."}
          </p>
          <LinkButton
            to={
              active === "client"
                ? "/client/projects/new"
                : "/freelancer/discover"
            }
          >
            {active === "client" ? (
              <>
                <Plus size={17} /> Publish project
              </>
            ) : (
              "Explore projects"
            )}
          </LinkButton>
        </div>
        <Orbit className="miniOrbit" size={100} />
      </div>
      <QueryView query={q}>
        {(items) => (
          <>
            <div className="grid stats">
              {[
                ["Projects", items.length],
                [
                  "In progress",
                  items.filter((p) => p.status === "in_progress").length,
                ],
                [
                  "Completed",
                  items.filter((p) => p.status === "completed").length,
                ],
              ].map(([label, n]) => (
                <div className="project" key={label}>
                  <small>{label}</small>
                  <h2>{n}</h2>
                </div>
              ))}
            </div>
            <div className="spread">
              <h2>Your projects</h2>
              <LinkButton to={`/${active}/projects`} outline>
                View all
              </LinkButton>
            </div>
            {items.length ? (
              <div className="grid">
                {items.slice(0, 3).map((p) => (
                  <ProjectCard key={p.id} project={p} role={active} />
                ))}
              </div>
            ) : (
              <Empty
                title="No projects yet"
                description="Your collaborations will appear here."
              />
            )}
          </>
        )}
      </QueryView>
      {active === "freelancer" && (
        <>
          <div className="spread">
            <h2>Your proposals</h2>
            <LinkButton to="/freelancer/proposals" outline>
              View proposals
            </LinkButton>
          </div>
          <QueryView query={proposals}>
            {(items) => (
              <div className="grid stats">
                {["pending", "accepted", "rejected", "withdrawn"].map((s) => (
                  <div className="project" key={s}>
                    <small>{s}</small>
                    <h2>{items.filter((p) => p.status === s).length}</h2>
                  </div>
                ))}
              </div>
            )}
          </QueryView>
          <div className="spread">
            <h2>Recommended for you</h2>
            <LinkButton to="/freelancer/matches" outline>
              All matches
            </LinkButton>
          </div>
          {matches.error ? (
            <p role="status" className="hint">
              Recommendations unavailable. You can still discover open projects.
            </p>
          ) : (
            <QueryView query={matches}>
              {(items) =>
                items.some((m) => m.project) ? (
                  <div className="grid">
                    {items
                      .filter((m) => m.project)
                      .sort(
                        (a, b) => Number(b.match_score) - Number(a.match_score),
                      )
                      .slice(0, 3)
                      .map((m) => (
                        <ProjectCard
                          key={m.id}
                          project={m.project!}
                          role="freelancer"
                          match={m}
                        />
                      ))}
                  </div>
                ) : (
                  <Empty
                    title="No recommendations yet"
                    description="Add skills to your profile to improve matching."
                  />
                )
              }
            </QueryView>
          )}
        </>
      )}
    </>
  );
}