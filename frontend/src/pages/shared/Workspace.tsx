import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { projectsApi, proposalsApi } from "../../api/projects";
import { deliveryApi, chatApi, reviewsApi } from "../../api/collaboration";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { useQuery } from "../../hooks/useQuery";
import {
  Heading,
  QueryView,
  Empty,
  Button,
  Badge,
  LinkButton,
  Notice,
  Submit,
  Stars,
} from "../../components/common/UI";
import { dateTime, fullName, safeUrl } from "../../utils/format";
import type { Project, Deliverable } from "../../types";
function DeliveryForm({
  projectId,
  existing,
  refresh,
  onCancel,
}: {
  projectId: number;
  existing?: Deliverable;
  refresh: () => void;
  onCancel: () => void;
}) {
  const a = useAction(),
    [title, setTitle] = useState(existing?.title || ""),
    [description, setDescription] = useState(existing?.description || ""),
    [file, setFile] = useState(existing?.file_url || ""),
    [link, setLink] = useState(existing?.submission_url || "");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (
      !title.trim() ||
      (!file && !link) ||
      (file && !safeUrl(file)) ||
      (link && !safeUrl(link))
    ) {
      a.setError("Provide a title and at least one valid http or https URL.");
      return;
    }
    const body = {
      title: title.trim(),
      description: description.trim() || null,
      file_url: file.trim() || null,
      submission_url: link.trim() || null,
    };
    const result = await a.run(() =>
      existing
        ? deliveryApi.resubmit(existing.id, body)
        : deliveryApi.submit(projectId, body),
    );
    if (result) {
      refresh();
      onCancel();
    }
  }
  return (
    <form className="project form" onSubmit={submit}>
      <h3>{existing ? "Resubmit deliverable" : "Submit work"}</h3>
      {existing?.revision_feedback && (
        <p className="hint">Revision feedback: {existing.revision_feedback}</p>
      )}
      <label>
        Title
        <input
          required
          maxLength={150}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        Description
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <label>
        File URL
        <input
          type="url"
          value={file}
          onChange={(e) => setFile(e.target.value)}
        />
      </label>
      <label>
        Submission URL
        <input
          type="url"
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
      </label>
      <Notice error={a.error} />
      <div className="actions">
        <Submit busy={a.busy}>Submit</Submit>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
function DeliveryCard({
  d,
  canReview,
  canResubmit,
  refresh,
  resubmit,
}: {
  d: Deliverable;
  canReview: boolean;
  canResubmit: boolean;
  refresh: () => void;
  resubmit: () => void;
}) {
  const a = useAction(),
    [revision, setRevision] = useState(false),
    [feedback, setFeedback] = useState("");
  return (
    <article className="project delivery">
      <div className="spread">
        <h3>{d.title}</h3>
        <Badge status={d.status} />
      </div>
      <p className="preserve">{d.description || "No description."}</p>
      <div className="actions">
        {safeUrl(d.file_url) && (
          <a
            className="button outline"
            href={safeUrl(d.file_url)}
            target="_blank"
            rel="noreferrer"
          >
            Open file
          </a>
        )}
        {safeUrl(d.submission_url) && (
          <a
            className="button outline"
            href={safeUrl(d.submission_url)}
            target="_blank"
            rel="noreferrer"
          >
            View submission
          </a>
        )}
      </div>
      <small>
        Submitted {dateTime(d.submitted_at)} · Reviewed{" "}
        {dateTime(d.reviewed_at)}
      </small>
      {d.revision_feedback && (
        <div className="hint">Revision feedback: {d.revision_feedback}</div>
      )}
      <Notice error={a.error} />
      {canReview && d.status === "submitted" && (
        <div className="actions">
          <Button
            disabled={a.busy}
            onClick={() => {
              if (window.confirm("Approve this deliverable?"))
                void a.run(async () => {
                  await deliveryApi.approve(d.id);
                  refresh();
                });
            }}
          >
            Approve
          </Button>
          <Button
            variant="outline"
            disabled={a.busy}
            onClick={() => setRevision((v) => !v)}
          >
            Request revision
          </Button>
        </div>
      )}
      {revision && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!feedback.trim()) {
              a.setError("Revision feedback is required.");
              return;
            }
            void a.run(async () => {
              await deliveryApi.revise(d.id, feedback.trim());
              setRevision(false);
              refresh();
            });
          }}
        >
          <label>
            Revision feedback
            <textarea
              required
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
            />
          </label>
          <div className="actions">
            <Submit busy={a.busy}>Send revision request</Submit>
            <Button variant="outline" onClick={() => setRevision(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {canResubmit && d.status === "revision_requested" && (
        <Button onClick={resubmit}>Resubmit work</Button>
      )}
    </article>
  );
}
function ReviewForm({
  project,
  revieweeId,
}: {
  project: Project;
  revieweeId: number;
}) {
  const { user } = useAuth(),
    a = useAction(),
    q = useQuery("project-reviews-" + project.id, (s) =>
      reviewsApi.list(project.id, s),
    ),
    [rating, setRating] = useState(5),
    [comment, setComment] = useState("");
  return (
    <>
      <h2>Reviews</h2>
      <QueryView query={q}>
        {(items) => (
          <>
            {items.map((r) => (
              <article key={r.id} className="project">
                <div className="spread">
                  <strong>{fullName(r.reviewer)}</strong>
                  <Stars rating={r.rating} />
                </div>
                <p>{r.comment || "No comment."}</p>
              </article>
            ))}
            {items.some((r) => r.reviewer_id === user?.id) ? (
              <div className="hint">
                You have already reviewed this collaboration.
              </div>
            ) : (
              <form
                className="project form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void a.run(async () => {
                    await reviewsApi.create(project.id, {
                      reviewee_id: revieweeId,
                      rating,
                      comment: comment.trim() || null,
                    });
                    q.refresh();
                  }, "Review submitted.");
                }}
              >
                <h3>Rate your collaborator</h3>
                <fieldset>
                  <legend>Rating</legend>
                  <div className="stars rating-input">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <label key={n} className="check">
                        <input
                          type="radio"
                          name="rating"
                          value={n}
                          checked={rating === n}
                          onChange={() => setRating(n)}
                        />
                        {n} ★
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label>
                  Comment
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </label>
                <Notice error={a.error} success={a.success} />
                <Submit busy={a.busy}>Submit review</Submit>
              </form>
            )}
          </>
        )}
      </QueryView>
    </>
  );
}
function WorkspaceContent({
  project: p,
  refreshProject,
}: {
  project: Project;
  refreshProject: () => void;
}) {
  const { role } = useParams(),
    { user } = useAuth(),
    nav = useNavigate(),
    a = useAction();
  const freelancer = p.accepted_proposal?.freelancer_id,
    client = role === "client" && p.client_id === user?.id,
    hired = role === "freelancer" && freelancer === user?.id,
    inProgress = p.status === "in_progress",
    finished = p.status === "completed";
  const q = useQuery(
      "deliverables-" + p.id,
      (s) => deliveryApi.list(p.id, s),
      (client || hired) && (inProgress || finished),
    ),
    [edit, setEdit] = useState<Deliverable | "new" | null>(null);
  if ((!client && !hired) || (!inProgress && !finished))
    return (
      <Empty
        title="Workspace unavailable"
        description="Only the client and selected freelancer can access this project workspace."
      />
    );
  return (
    <>
      <Heading
        title={p.title}
        description="Collaboration workspace"
        action={
          <LinkButton to={`/${role}/projects/${p.id}`} outline>
            Project details
          </LinkButton>
        }
      />
      <div className="banner">
        <div>
          <Badge status={p.status} />
          <h2>Deliver and collaborate.</h2>
          <p>Delivery deadline: {dateTime(p.delivery_deadline)}</p>
          <p>
            Freelancer:{" "}
            {fullName(hired ? user : p.accepted_proposal?.freelancer)}
          </p>
          <div className="actions">
            {freelancer && (
              <Button
                disabled={a.busy}
                onClick={() =>
                  void a.run(async () => {
                    const c = await chatApi.create(p.id, freelancer);
                    nav(`/${role}/messages/${c.id}`);
                  })
                }
              >
                Open chat
              </Button>
            )}
          </div>
          <Notice error={a.error} />
        </div>
      </div>
      <div className="spread">
        <h2>Deliverables</h2>
        {hired && inProgress && (
          <Button onClick={() => setEdit("new")}>Submit deliverable</Button>
        )}
      </div>
      {edit && (
        <DeliveryForm
          key={edit === "new" ? "new" : edit.id}
          projectId={p.id}
          existing={edit === "new" ? undefined : edit}
          onCancel={() => setEdit(null)}
          refresh={() => {
            q.refresh();
            refreshProject();
          }}
        />
      )}
      <QueryView query={q}>
        {(items) => (
          <>
            {items.length ? (
              <div className="stack">
                <label className="approval-progress">
                  {items.filter((d) => d.status === "approved").length} of{" "}
                  {items.length} deliverables approved
                  <progress
                    value={items.filter((d) => d.status === "approved").length}
                    max={items.length}
                  />
                </label>
                {items.map((d) => (
                  <DeliveryCard
                    key={d.id}
                    d={d}
                    canReview={client && inProgress}
                    canResubmit={hired && inProgress}
                    refresh={() => {
                      q.refresh();
                      refreshProject();
                    }}
                    resubmit={() => setEdit(d)}
                  />
                ))}
              </div>
            ) : (
              <Empty title="No deliverables submitted" />
            )}
            {client && inProgress && (
              <div className="project">
                <h3>Complete project</h3>
                <p>
                  Approve all submitted deliverables before completing the
                  project.
                </p>
                <Button
                  disabled={
                    a.busy ||
                    !items.length ||
                    items.some((d) => d.status !== "approved")
                  }
                  onClick={() => {
                    if (window.confirm("Mark this project as completed?"))
                      void a.run(async () => {
                        await projectsApi.complete(p.id);
                        refreshProject();
                      }, "Project completed.");
                  }}
                >
                  Complete project
                </Button>
              </div>
            )}
          </>
        )}
      </QueryView>
      {finished && freelancer && (
        <ReviewForm
          project={p}
          revieweeId={client ? freelancer : p.client_id}
        />
      )}
    </>
  );
}
export default function Workspace() {
  const { id, role } = useParams();
  const { user } = useAuth();
  const q = useQuery("workspace-" + role + "-" + id, async (s) => {
    const project = await projectsApi.get(Number(id), s);
    if (
      project.accepted_proposal ||
      !["in_progress", "completed"].includes(project.status)
    )
      return project;
    if (role === "client" && project.client_id !== user?.id) return project;
    const rows =
      role === "client"
        ? await proposalsApi.list(project.id, s)
        : await proposalsApi.mine(s);
    return {
      ...project,
      accepted_proposal: rows.find(
        (row) => row.project_id === project.id && row.status === "accepted",
      ),
    };
  });
  return (
    <QueryView query={q}>
      {(p) => <WorkspaceContent project={p} refreshProject={q.refresh} />}
    </QueryView>
  );
}
