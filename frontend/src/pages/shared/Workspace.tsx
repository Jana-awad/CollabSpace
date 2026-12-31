import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { projectsApi, proposalsApi } from "../../api/projects";
import { deliveryApi, chatApi, reviewsApi } from "../../api/collaboration";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { useQuery } from "../../hooks/useQuery";
import { useConfirm } from "../../context/ConfirmContext";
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
  const a = useAction();

  const [title, setTitle] = useState(existing?.title || "");
  const [description, setDescription] = useState(existing?.description || "");
  const [file, setFile] = useState(existing?.file_url || "");
  const [link, setLink] = useState(existing?.submission_url || "");

  async function submit(e: FormEvent) {
    e.preventDefault();

    if (a.busy) return;

    // Remove unnecessary spaces before validating.
    const cleanTitle = title.trim();
    const fileUrl = file.trim();
    const submissionUrl = link.trim();

    // Validate the deliverable title.
    if (!cleanTitle || cleanTitle.length > 150) {
      a.setError("Please enter a title between 1 and 150 characters.");
      return;
    }

    // At least one submission link is required.
    if (!fileUrl && !submissionUrl) {
      a.setError("Please provide a file URL or submission URL.");
      return;
    }

    // Only valid HTTP and HTTPS URLs are allowed.
    if (fileUrl && (!/^https?:\/\//i.test(fileUrl) || !safeUrl(fileUrl))) {
      a.setError("Please provide a valid file URL.");
      return;
    }

    if (
      submissionUrl &&
      (!/^https?:\/\//i.test(submissionUrl) || !safeUrl(submissionUrl))
    ) {
      a.setError("Please provide a valid submission URL.");
      return;
    }

    const body = {
      title: cleanTitle,
      description: description.trim() || null,
      file_url: fileUrl || null,
      submission_url: submissionUrl || null,
    };

    // Submit new work or update an existing deliverable.
    const result = await a.run(() =>
      existing
        ? deliveryApi.resubmit(existing.id, body)
        : deliveryApi.submit(projectId, body),
    );

    // Close the form only after a successful request.
    if (result) {
      refresh();
      onCancel();
    }
  }

  return (
    <form className="project form" onSubmit={submit} noValidate>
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
          disabled={a.busy}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>

      <label>
        Description (optional)
        <textarea
          value={description}
          disabled={a.busy}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>

      <p className="hint">Provide at least one valid HTTP or HTTPS link.</p>

      <label>
        File URL
        <input
          type="url"
          value={file}
          disabled={a.busy}
          placeholder="https://example.com/file.pdf"
          onChange={(e) => setFile(e.target.value)}
        />
      </label>

      <label>
        Submission URL
        <input
          type="url"
          value={link}
          disabled={a.busy}
          placeholder="https://example.com/submission"
          onChange={(e) => setLink(e.target.value)}
        />
      </label>

      <Notice error={a.error} />

      <div className="actions">
        <Submit busy={a.busy}>
          {existing ? "Resubmit work" : "Submit deliverable"}
        </Submit>

        <Button variant="outline" disabled={a.busy} onClick={onCancel}>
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
  const a = useAction();
  const confirm = useConfirm();

  const [revision, setRevision] = useState(false);
  const [feedback, setFeedback] = useState("");

  // Only submitted work can be reviewed by the client.
  const reviewAvailable = canReview && d.status === "submitted";

  // Approve the deliverable.
  async function approveWork() {
    if (!reviewAvailable || a.busy) return;

    const accepted = await confirm({
      title: "Approve this deliverable?",
      message: "The submitted work will be marked as approved.",
      confirmLabel: "Approve deliverable",
    });
    if (!accepted) {
      return;
    }

    const result = await a.run(
      () => deliveryApi.approve(d.id),
      "Deliverable approved successfully.",
    );

    if (result) {
      setRevision(false);
      setFeedback("");
      refresh();
    }
  }

  // Request revisions with required feedback.
  async function requestRevision(e: FormEvent) {
    e.preventDefault();

    if (!reviewAvailable || a.busy) return;

    const cleanFeedback = feedback.trim();

    if (!cleanFeedback) {
      a.setError("Revision feedback is required.");
      return;
    }

    const result = await a.run(
      () => deliveryApi.revise(d.id, cleanFeedback),
      "Revision request sent successfully.",
    );

    // Close the form only after a successful request.
    if (result) {
      setRevision(false);
      setFeedback("");
      refresh();
    }
  }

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

      <Notice error={a.error} success={a.success} />

      {reviewAvailable && !revision && (
        <div className="actions">
          <Button disabled={a.busy} onClick={() => void approveWork()}>
            Approve
          </Button>

          <Button
            variant="outline"
            disabled={a.busy}
            onClick={() => {
              a.setError("");
              setRevision(true);
            }}
          >
            Request revision
          </Button>
        </div>
      )}

      {reviewAvailable && revision && (
        <form onSubmit={requestRevision} noValidate>
          <label>
            Revision feedback
            <textarea
              required
              disabled={a.busy}
              value={feedback}
              placeholder="Explain what needs to be improved."
              onChange={(e) => setFeedback(e.target.value)}
            />
          </label>

          <div className="actions">
            <Submit busy={a.busy}>Send revision request</Submit>

            <Button
              variant="outline"
              disabled={a.busy}
              onClick={() => {
                setRevision(false);
                setFeedback("");
                a.setError("");
              }}
            >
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
  const confirm = useConfirm();

  const freelancer = p.accepted_proposal?.freelancer_id;

  // Only the project owner with a hired freelancer
  // can access the client collaboration workspace.
  const client =
    role === "client" && Boolean(user && freelancer && p.client_id === user.id);

  const hired =
    role === "freelancer" && Boolean(user && freelancer === user.id);

  const inProgress = p.status === "in_progress";
  const finished = p.status === "completed";

  // Refresh deliverables every 30 seconds for both
  // the client and hired freelancer during active work.
  const q = useQuery(
    `deliverables-${role}-${user?.id}-${p.id}`,
    (s) => deliveryApi.list(p.id, s),
    (client || hired) && (inProgress || finished),
    (client || hired) && inProgress ? 30000 : 0,
  );

  const [edit, setEdit] = useState<Deliverable | "new" | null>(null);

  const [deliveryMessage, setDeliveryMessage] = useState("");

  // Keep project completion feedback separate from chat actions.
  const completion = useAction();

  // A project can be completed only when all work is approved.
  function canCompleteProject(items: Deliverable[]) {
    return (
      client &&
      inProgress &&
      Boolean(freelancer) &&
      !q.error &&
      items.length > 0 &&
      items.every(
        (item) =>
          item.status === "approved" && item.freelancer_id === freelancer,
      )
    );
  }

  // Complete the collaboration.
  async function finishProject(items: Deliverable[]) {
    if (completion.busy || !canCompleteProject(items)) {
      return;
    }

    const accepted = await confirm({
      title: "Complete this project?",
      message: "The collaboration will be marked as completed.",
      confirmLabel: "Complete project",
    });
    if (!accepted) {
      return;
    }

    const result = await completion.run(
      () => projectsApi.complete(p.id),
      "Project completed successfully.",
    );

    if (result) {
      refreshProject();
      q.refresh();
    }
  }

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

          <h3>Project brief</h3>

          <p className="preserve">
            {p.description || "No project description available."}
          </p>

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

        {(client || hired) && (
          <div className="actions">
            <Button
              variant="outline"
              onClick={() => {
                q.refresh();
                refreshProject();
              }}
            >
              Refresh
            </Button>

            {hired && inProgress && (
              <Button
                disabled={edit !== null}
                onClick={() => {
                  setDeliveryMessage("");
                  setEdit("new");
                }}
              >
                Submit deliverable
              </Button>
            )}
          </div>
        )}
      </div>

      <Notice success={deliveryMessage} />

      {client && (
        <Notice error={completion.error} success={completion.success} />
      )}

      {edit && hired && inProgress && (
        <DeliveryForm
          key={edit === "new" ? "new" : edit.id}
          projectId={p.id}
          existing={edit === "new" ? undefined : edit}
          onCancel={() => setEdit(null)}
          refresh={() => {
            q.refresh();

            setDeliveryMessage(
              edit === "new"
                ? "Deliverable submitted successfully."
                : "Deliverable resubmitted successfully.",
            );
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
                    canReview={
                      client && inProgress && d.freelancer_id === freelancer
                    }
                    canResubmit={
                      hired &&
                      inProgress &&
                      d.freelancer_id === user?.id &&
                      edit === null
                    }
                    refresh={() => {
                      q.refresh();
                    }}
                    resubmit={() => {
                      setDeliveryMessage("");
                      setEdit(d);
                    }}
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
                  {q.error
                    ? "Refresh the deliverables before completing the project."
                    : items.length === 0
                      ? "At least one deliverable must be submitted."
                      : canCompleteProject(items)
                        ? "All deliverables are approved. You can complete the project."
                        : "Approve all deliverables before completing the project."}
                </p>

                <Button
                  disabled={completion.busy || !canCompleteProject(items)}
                  onClick={() => void finishProject(items)}
                >
                  {completion.busy
                    ? "Completing project..."
                    : "Complete project"}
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

  const q = useQuery(
    `workspace-${role}-${user?.id}-${id}`,
    async (s) => {
      // Retrieve the project's latest information.
      const project = await projectsApi.get(Number(id), s);

      if (
        project.accepted_proposal ||
        !["in_progress", "completed"].includes(project.status)
      ) {
        return project;
      }

      // Do not retrieve private proposals for another client.
      if (role === "client" && project.client_id !== user?.id) {
        return project;
      }

      // Find the accepted proposal if it is not included
      // in the project response.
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
    },
    Boolean(user && id && role),

    role === "client" || role === "freelancer" ? 30000 : 0,
  );

  return (
    <QueryView query={q}>
      {(p) => (
        <WorkspaceContent
          key={`${role}-${user?.id}-${p.id}`}
          project={p}
          refreshProject={q.refresh}
        />
      )}
    </QueryView>
  );
}
