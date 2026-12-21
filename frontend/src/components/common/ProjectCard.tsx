import { Tags, Badge, Countdown, LinkButton, ScoreRing } from "./UI";
import type { Project, AiMatch, Role } from "../../types";
import { effectiveStatus, money, fullName } from "../../utils/format";
import { Briefcase } from "lucide-react";
import { useState, useEffect } from "react";

export function ProjectCard({
  project: p,
  role,
  match,
}: {
  project: Project;
  role: Role;
  match?: AiMatch;
}) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setTick((previous) => previous + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <article className="project">
      <div className="spread">
        <div className="mark">
          <Briefcase size={20} />
        </div>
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
          <p>{match.explanation}</p>
        </div>
      )}

      <div className="spread">
        <strong className="price">{money(p.budget, p.currency)}</strong>

        <Countdown deadline={p.application_deadline} status={p.status} />
      </div>

      <LinkButton to={`/${role}/projects/${p.id}`} outline>
        View project
      </LinkButton>
    </article>
  );
}
