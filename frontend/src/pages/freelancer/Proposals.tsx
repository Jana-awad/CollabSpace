import { StatusFilter } from "../../components/common/StatusFilter";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { proposalsApi } from "../../api/projects";
import { chatApi } from "../../api/collaboration";
import { useQuery } from "../../hooks/useQuery";
import { useAction } from "../../hooks/useAction";
import { useConfirm } from "../../context/ConfirmContext";
import {
  Heading,
  QueryView,
  Empty,
  Badge,
  Button,
  Notice,
  LinkButton,
} from "../../components/common/UI";
import { money, dateTime } from "../../utils/format";
export default function Proposals() {
  const q = useQuery("my-proposals", (s) => proposalsApi.mine(s)),
    a = useAction(),
    confirm = useConfirm(),
    nav = useNavigate(),
    [status, setStatus] = useState("all");
  return (
    <>
      <Heading
        title="My proposals"
        description="Track your applications and hiring decisions."
        action={
          <LinkButton to="/freelancer/discover">Find projects</LinkButton>
        }
      />
      <StatusFilter
        options={["pending", "accepted", "rejected", "withdrawn"]}
        values={q.data?.map((p) => p.status)}
        selected={status}
        onChange={setStatus}
      />
      <Notice error={a.error} success={a.success} />
      <QueryView query={q}>
        {(items) => {
          const rows = items.filter(
            (p) => status === "all" || p.status === status,
          );
          return rows.length ? (
            <div className="stack">
              {rows.map((p) => (
                <article className="project proposal" key={p.id}>
                  <div className="spread">
                    <h3>{p.project?.title || `Project #${p.project_id}`}</h3>
                    <Badge status={p.status} />
                  </div>
                  <p>
                    <strong className="price">
                      {money(p.proposed_price, p.project?.currency)}
                    </strong>{" "}
                    · {p.estimated_duration_days} days
                  </p>
                  <div>
                    <strong>Proposal message</strong>
                    <p className="preserve">{p.cover_letter}</p>
                  </div>
                  <small>Submitted {dateTime(p.submitted_at)}</small>
                  <div className="actions">
                    <LinkButton
                      to={`/freelancer/projects/${p.project_id}`}
                      outline
                    >
                      Details
                    </LinkButton>
                    {p.status === "pending" && (
                      <Button
                        variant="danger"
                        disabled={a.busy}
                        onClick={async () => {
                          const accepted = await confirm({
                            title: "Withdraw this proposal?",
                            message:
                              "You will no longer be considered for this project.",
                            confirmLabel: "Withdraw proposal",
                            danger: true,
                          });
                          if (accepted)
                            void a.run(async () => {
                              await proposalsApi.withdraw(p.id);
                              q.refresh();
                            }, "Proposal withdrawn.");
                        }}
                      >
                        Withdraw
                      </Button>
                    )}
                    {p.status !== "withdrawn" && (
                      <Button
                        variant="outline"
                        disabled={a.busy}
                        onClick={() =>
                          void a.run(async () => {
                            const c = await chatApi.create(
                              p.project_id,
                              p.freelancer_id,
                            );
                            nav(`/freelancer/messages/${c.id}`);
                          })
                        }
                      >
                        Chat
                      </Button>
                    )}
                    {p.status === "accepted" && (
                      <LinkButton
                        to={`/freelancer/projects/${p.project_id}/workspace`}
                      >
                        Workspace
                      </LinkButton>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty
              title="No proposals in this view"
              description="Explore open projects and submit a proposal."
            />
          );
        }}
      </QueryView>
    </>
  );
}
