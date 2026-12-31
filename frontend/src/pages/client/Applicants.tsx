import { useDeadlines } from "../../hooks/useDeadlines";
import { PortfolioPeek } from "../../components/common/Artwork";
import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { projectsApi, proposalsApi, matchesApi } from "../../api/projects";
import { chatApi } from "../../api/collaboration";
import { useAuth } from "../../context/AuthContext";
import { useQuery } from "../../hooks/useQuery";
import { useAction } from "../../hooks/useAction";
import { useConfirm } from "../../context/ConfirmContext";
import {
  Avatar,
  Badge,
  Button,
  Countdown,
  Empty,
  Heading,
  LinkButton,
  Notice,
  QueryView,
  ScoreRing,
} from "../../components/common/UI";
import { dateTime, effectiveStatus, fullName, money } from "../../utils/format";
import type { Project, Proposal } from "../../types";
// CS-59: Compare project applicants
function ApplicantComparison({
  applicants,
  currency,
}: {
  applicants: Proposal[];
  currency: string;
}) {
  if (applicants.length < 2) return null;

  return (
    <details className="project comparison">
      <summary>Compare {applicants.length} applicants</summary>
      <p>Compare proposals before making a hiring decision.</p>

      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Applicant comparison"
      >
        <table style={{ width: "100%", textAlign: "left" }}>
          <thead>
            <tr>
              <th>Freelancer</th>
              <th>Price</th>
              <th>Duration</th>
              <th>Experience</th>
              <th>Skills</th>
              <th>Proposal Message</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {applicants.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="person">
                    <Avatar user={item.freelancer} />
                    {fullName(item.freelancer)}
                  </div>
                </td>

                <td>{money(item.proposed_price, currency)}</td>

                <td>{item.estimated_duration_days} days</td>

                <td>{item.freelancer?.years_of_experience ?? "N/A"}</td>

                <td>
                  {item.freelancer?.skills
                    ?.map((s) => s.skill?.name || s.skill_id)
                    .join(", ") || "No skills listed"}
                </td>

                <td>{item.cover_letter}</td>

                <td>
                  <Badge status={item.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
function ApplicantList({ project: p }: { project: Project }) {
  const nav = useNavigate(),
    a = useAction(),
    confirm = useConfirm();
  useDeadlines([p]);
  const closed = effectiveStatus(p) === "applications_closed";
  const q = useQuery("applicants-" + p.id, (s) => proposalsApi.list(p.id, s));
  const ai = useQuery(
    "applicant-matches-" + p.id,
    (s) => matchesApi.freelancers(p.id, s),
    closed && !!q.data?.some((x) => x.status === "pending"),
  );
  const [rank, setRank] = useState(false);
  const generation = useAction();
  const scores = new Map(
    (ai.data || [])
      .filter((x) => x.match_type === "freelancer_match")
      .map((x) => [x.user_id, x]),
  );
  async function decide(proposal: Proposal, decision: "accept" | "reject") {
    if (!closed) return;
    const accepted = await confirm({
      title: decision === "accept" ? "Hire this freelancer?" : "Reject proposal?",
      message:
        decision === "accept"
          ? "Other pending proposals for this project will be rejected."
          : "This proposal will be marked as rejected.",
      confirmLabel: decision === "accept" ? "Hire freelancer" : "Reject proposal",
      danger: decision === "reject",
    });
    if (!accepted)
      return;
    const r = await a.run(() =>
      decision === "accept"
        ? proposalsApi.accept(proposal.id)
        : proposalsApi.reject(proposal.id),
    );
    if (r) {
      q.refresh();
      if (decision === "accept") nav(`/client/projects/${p.id}`);
    }
  }
  async function chat(proposal: Proposal) {
    const c = await a.run(() => chatApi.create(p.id, proposal.freelancer_id));
    if (c) nav(`/client/messages/${c.id}`);
  }
  return (
    <>
      <Heading
        title="Applicants"
        description={p.title}
        action={
          <LinkButton to={`/client/projects/${p.id}`} outline>
            Project details
          </LinkButton>
        }
      />
      <div className="project hiring-panel">
        <div className="spread">
          <Badge status={effectiveStatus(p)} />
          <Countdown deadline={p.application_deadline} status={p.status} />
        </div>
        {!closed ? (
          <p>
            Ranked AI recommendations and hiring decisions are available when
            applications close.
          </p>
        ) : (
          <p>
            Review proposals manually or use AI-ranked suggestions. You make the
            final hiring decision.
          </p>
        )}
        <Notice error={a.error} />
        {closed && ai.error && (
          <div className="notice error">
            <span>
              Recommendations unavailable. Manual review is available.
            </span>
            <Button variant="outline" onClick={ai.refresh}>
              Retry
            </Button>
          </div>
        )}
        {closed && ai.loading && (
          <p role="status">Loading AI recommendations…</p>
        )}
        {closed &&
          ai.data?.length === 0 &&
          q.data?.some((item) => item.status === "pending") && (
            <div className="actions">
              <Button
                disabled={generation.busy || a.busy}
                onClick={() =>
                  void generation.run(async () => {
                    await matchesApi.generateFreelancers(p.id);
                    setRank(true);
                    ai.refresh();
                  })
                }
              >
                {generation.busy
                  ? "Analyzing proposals..."
                  : "Generate AI matches"}
              </Button>
              <Notice error={generation.error} />
            </div>
          )}
        {closed && ai.data && ai.data.length > 0 && (
          <label className="check">
            <input
              type="checkbox"
              checked={rank}
              onChange={(e) => setRank(e.target.checked)}
            />{" "}
            Sort by AI match score
          </label>
        )}
      </div>
      <QueryView query={q}>
        {(items) => {
          const accepted = items.some((i) => i.status === "accepted");
          const sorted = [...items].sort((x, y) =>
            rank
              ? Number(scores.get(y.freelancer_id)?.match_score ?? -1) -
                Number(scores.get(x.freelancer_id)?.match_score ?? -1)
              : 0,
          );
          return (
            <>
              <ApplicantComparison applicants={sorted} currency={p.currency} />
              {items.length ? (
                <div className="stack">
                  {sorted.map((item, index) => {
                    const match =
                      closed && item.status === "pending"
                        ? scores.get(item.freelancer_id)
                        : undefined;
                    return (
                      <article className="project applicant" key={item.id}>
                        <div className="spread">
                          <div className="person">
                            <Avatar user={item.freelancer} />
                            <div>
                              <h3>{fullName(item.freelancer)}</h3>
                              <p>
                                {item.freelancer?.professional_title ||
                                  "Freelancer"}
                              </p>
                              {item.freelancer?.years_of_experience != null && (
                                <small>
                                  {item.freelancer.years_of_experience} years of
                                  experience
                                </small>
                              )}
                            </div>
                          </div>
                          <Badge status={item.status} />
                        </div>
                        <div className="form-grid">
                          <div>
                            <small>Price</small>
                            <h3>{money(item.proposed_price, p.currency)}</h3>
                          </div>
                          <div>
                            <small>Duration</small>
                            <h3>{item.estimated_duration_days} days</h3>
                          </div>
                        </div>
                        <div>
                          <strong>Proposal message</strong>
                          <p className="preserve">{item.cover_letter}</p>
                        </div>
                        {item.freelancer?.skills && (
                          <div className="tags">
                            {item.freelancer.skills.map((s) => (
                              <span key={s.skill_id}>
                                {s.skill?.name || s.skill_id}
                              </span>
                            ))}
                          </div>
                        )}
                        {match && (
                          <div className="match-row">
                            <ScoreRing score={match.match_score} />
                            <div>
                              <strong>
                                {rank ? "AI match #" + (index + 1) : "AI match"}
                              </strong>
                              <p>{match.explanation}</p>
                              <small>AI suggestion · not a guarantee</small>
                            </div>
                          </div>
                        )}
                        <PortfolioPeek id={item.freelancer_id} />
                        <div className="actions">
                          <LinkButton
                            to={`/client/talent/${item.freelancer_id}`}
                            outline
                          >
                            View profile
                          </LinkButton>
                          {item.status !== "withdrawn" && (
                            <Button
                              variant="outline"
                              disabled={a.busy}
                              onClick={() => void chat(item)}
                            >
                              Chat
                            </Button>
                          )}
                          {item.status === "pending" && (
                            <>
                              <Button
                                disabled={!closed || accepted || a.busy}
                                onClick={() => void decide(item, "accept")}
                              >
                                Accept
                              </Button>
                              <Button
                                variant="danger"
                                disabled={!closed || accepted || a.busy}
                                onClick={() => void decide(item, "reject")}
                              >
                                Reject
                              </Button>
                            </>
                          )}
                        </div>
                        <small>Submitted {dateTime(item.submitted_at)}</small>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <Empty
                  title="No applicants received"
                  description="There are no proposals for this project yet."
                />
              )}
              {closed && !accepted && (
                <Button
                  variant="outline"
                  disabled={a.busy}
                  onClick={async () => {
                    const accepted = await confirm({
                      title: "Close project without hiring?",
                      message: "The project will be cancelled and no applicant will be hired.",
                      confirmLabel: "Close project",
                      danger: true,
                    });
                    if (accepted)
                      void a.run(async () => {
                        await projectsApi.cancel(p.id);
                        nav("/client/projects");
                      });
                  }}
                >
                  Choose not to hire
                </Button>
              )}
            </>
          );
        }}
      </QueryView>
    </>
  );
}
export default function Applicants() {
  const { id } = useParams(),
    { user } = useAuth(),
    q = useQuery("applicant-project-" + id, (s) =>
      projectsApi.get(Number(id), s),
    );
  return (
    <QueryView query={q}>
      {(p) =>
        p.client_id !== user?.id ? (
          <Empty title="You do not own this project" />
        ) : (
          <ApplicantList project={p} />
        )
      }
    </QueryView>
  );
}
