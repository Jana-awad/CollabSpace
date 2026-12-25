import { useDeadlines } from "../../hooks/useDeadlines";
import { OrbitScene } from "../../components/common/OrbitScene";
import { Samples, TalentActions } from "../../components/common/Artwork";
import { profileApi } from "../../api/profiles";

import { fullName, applicationsOpen } from "../../utils/format";
import { Sparkles, Plus } from "lucide-react";
import { Navigate, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useQuery } from "../../hooks/useQuery";
import { projectsApi, proposalsApi, matchesApi } from "../../api/projects";
import {
  Avatar,
  Loading,
  Notice,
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

  const proposals = useQuery(
    "dashboard-proposals",
    (s) => proposalsApi.mine(s),
    canFetch && active === "freelancer",
  );
  const q = useQuery(
    "dashboard-projects-" + active,
    (s) => projectsApi.mine(active, s, proposals.data ?? undefined),
    canFetch && (active === "client" || !!proposals.data),
  );
  const matches = useQuery(
    "dashboard-matches",
    (s) => matchesApi.projects(s),
    canFetch && active === "freelancer",
  );

  const talent = useQuery(
    "dashboard-talent",
    (s) => profileApi.talent({ page: 1, limit: 3 }, s),
    canFetch && active === "client",
  );
  const portfolio = useQuery(
    "dashboard-portfolio",
    (s) => profileApi.portfolios.list(s),
    canFetch && active === "freelancer",
  );
  useDeadlines(matches.data?.map((m) => m.project));
  const recommendations =
    matches.data?.filter(
      (m) =>
        m.match_type === "project_match" &&
        m.project &&
        applicationsOpen(m.project) &&
        m.project.client_id !== user?.id,
    ) ?? [];
  if (loading) return null;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.is_verified) {
    return <Navigate to="/verify" state={{ email: user.email }} replace />;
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
            {active === "client" ? "Start a project" : "Find your next project"}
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
          <LinkButton
            to={active === "client" ? "/client/talent" : "/freelancer/profile"}
            outline
          >
            {active === "client" ? "Find talent" : "Edit portfolio"}
          </LinkButton>
        </div>
        <OrbitScene compact />
      </div>
      {active === "freelancer" && !proposals.data ? (
        proposals.loading ? (
          <Loading />
        ) : (
          <Notice error={proposals.error} />
        )
      ) : (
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
      )}
      {active === "client" && (
        <>
          <div className="spread">
            <h2>Explore talent</h2>
            <LinkButton to="/client/talent" outline>
              Find talent
            </LinkButton>
          </div>
          <QueryView query={talent}>
            {(data) =>
              data.items.length ? (
                <div className="grid">
                  {data.items.map((person) => (
                    <article className="project talent" key={person.id}>
                      <div className="person">
                        <Avatar user={person} />
                        <div>
                          <h3>{fullName(person)}</h3>
                          <p>{person.professional_title}</p>
                        </div>
                      </div>
                      <TalentActions person={person} />
                    </article>
                  ))}
                </div>
              ) : (
                <Empty title="No freelancers found" />
              )
            }
          </QueryView>
        </>
      )}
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
              {() =>
                recommendations.length ? (
                  <div className="grid">
                    {recommendations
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
          <div className="spread">
            <h2>Your portfolio</h2>
            <LinkButton to="/freelancer/profile" outline>
              Manage portfolio
            </LinkButton>
          </div>
          <QueryView query={portfolio}>
            {(items) =>
              items.length ? (
                <Samples items={items} owner />
              ) : (
                <Empty
                  title="Showcase your work"
                  description="Add a portfolio item to your profile."
                />
              )
            }
          </QueryView>
        </>
      )}
    </>
  );
}
