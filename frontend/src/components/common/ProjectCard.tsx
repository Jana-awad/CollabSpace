import { useDeadlines } from "../../hooks/useDeadlines";
import { Avatar, Tags, Badge, Countdown, LinkButton, ScoreRing } from "./UI";
import type { Project, AiMatch, Role } from "../../types";
import { effectiveStatus, money, fullName } from "../../utils/format";
import { Briefcase } from "lucide-react";

export function ProjectCard({
  project: p,
  role,
  match,
}: {
  project: Project;
  role: Role;
  match?: AiMatch;
}) {
  useDeadlines([p]);

  return (
    <article className="project listing">
      <div className="spread">
        {p.client ? (
          <Avatar user={p.client} />
        ) : (
          <div className="mark">
            <Briefcase size={20} />
          </div>
        )}
        <Badge status={effectiveStatus(p)} />
      </div>

      <small>
        {p.category}
        {p.client ? " · " + fullName(p.client) : ""}
      </small>

      <h3>{p.title}</h3>

      <p className="clamp">{p.description}</p>

      <Tags skills={p.skills || []} />

      {match && (
        <div className="match-row">
          <ScoreRing score={match.match_score} />
          <div>
            <strong>AI project match</strong>
            <p>{match.explanation}</p>
          </div>
        </div>
      )}

      <div className="spread">
        <strong className="price">{money(p.budget, p.currency)}</strong>

        <Countdown deadline={p.application_deadline} status={p.status} />
      </div>

      <div className="listing-links">
        <LinkButton to={`/${role}/projects/${p.id}`} outline>
          View project
        </LinkButton>
        {role === "client" && effectiveStatus(p) === "applications_closed" && (
          <LinkButton to={`/client/projects/${p.id}/applicants`}>
            Review applicants
          </LinkButton>
        )}
      </div>
    </article>
  );
}
