import { StatusFilter } from "../../components/common/StatusFilter";
import { useDeadlines } from "../../hooks/useDeadlines";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useState, type FormEvent } from "react";
import { Plus, Clock, MessageCircle } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useQuery } from "../../hooks/useQuery";
import { useAction } from "../../hooks/useAction";
import { useConfirm } from "../../context/ConfirmContext";
import { projectsApi, proposalsApi } from "../../api/projects";
import { profileApi } from "../../api/profiles";
import { chatApi } from "../../api/collaboration";
import {
  Avatar,
  Heading,
  Button,
  LinkButton,
  QueryView,
  Empty,
  Notice,
  Badge,
  Tags,
  Countdown,
  Submit,
} from "../../components/common/UI";
import { ProjectCard } from "../../components/common/ProjectCard";
import {
  applicationsOpen,
  effectiveStatus,
  money,
  dateTime,
  fullName,
  toLocalDate,
} from "../../utils/format";
import type { Project, ProjectInput, Skill } from "../../types";
export function MyProjects() {
  const { role } = useParams();
  const active = role === "client" ? "client" : "freelancer";
  const q = useQuery("mine-" + active, (s) => projectsApi.mine(active, s));
  const [params, setParams] = useSearchParams();
  const statuses = [
    "open",
    "applications_closed",
    "in_progress",
    "completed",
    "cancelled",
  ];
  const requested = params.get("status") || "all";
  const status = statuses.includes(requested) ? requested : "all";
  function setStatus(value: string) {
    setParams(value === "all" ? {} : { status: value }, { replace: true });
  }
  useDeadlines(q.data ?? []);
  return (
    <>
      <Heading
        title="My projects"
        description="Manage your collaborations throughout their lifecycle."
        action={
          active === "client" ? (
            <LinkButton to="/client/projects/new">
              <Plus size={17} /> Publish project
            </LinkButton>
          ) : undefined
        }
      />
      <StatusFilter
        options={statuses}
        values={q.data?.map((p) => effectiveStatus(p))}
        selected={status}
        onChange={setStatus}
      />
      <QueryView query={q}>
        {(items) => {
          const rows = items.filter(
            (p) => status === "all" || effectiveStatus(p) === status,
          );
          return rows.length ? (
            <div className="grid">
              {rows.map((p) => (
                <ProjectCard key={p.id} project={p} role={active} />
              ))}
            </div>
          ) : (
            <Empty
              title="No projects in this view"
              description="Projects will appear as your collaborations grow."
            />
          );
        }}
      </QueryView>
    </>
  );
}
function ProjectForm({
  existing,
  skills,
}: {
  existing?: Project;
  skills: Skill[];
}) {
  const nav = useNavigate(),
    a = useAction(),
    [form, setForm] = useState({
      title: existing?.title || "",
      description: existing?.description || "",
      category: existing?.category || "",
      budget: existing ? String(existing.budget) : "",
      currency: existing?.currency || "USD",
      application_deadline: existing
        ? toLocalDate(existing.application_deadline)
        : "",
      delivery_deadline: existing
        ? toLocalDate(existing.delivery_deadline)
        : "",
      skill_ids: existing?.skills.map((s) => s.id) || [],
    });
  const [catalog, setCatalog] = useState(skills);
  const [skillName, setSkillName] = useState("");
  const skillAction = useAction();
  const [added, setAdded] = useState<Skill | null>(null);

  async function addSkill() {
    const name = skillName.trim();
    if (!name || skillAction.busy || a.busy) return;
    await skillAction.run(async () => {
      const skill =
        catalog.find((s) => s.name.toLowerCase() === name.toLowerCase()) ??
        (await profileApi.createSkill(name));
      setCatalog((current) =>
        current.some((s) => s.id === skill.id) ? current : [skill, ...current],
      );
      setForm((current) =>
        current.skill_ids.includes(skill.id)
          ? current
          : {
              ...current,
              skill_ids: [...current.skill_ids, skill.id],
            },
      );
      setAdded(skill);
      setSkillName("");
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (skillAction.busy) return;
    if (existing && !applicationsOpen(existing)) {
      a.setError(
        "Applications have closed. This project can no longer be edited.",
      );
      return;
    }
    if (
      !form.title.trim() ||
      !form.description.trim() ||
      !form.category.trim()
    ) {
      a.setError("Title, description and category are required.");
      return;
    }
    const app = new Date(form.application_deadline),
      delivery = new Date(form.delivery_deadline);
    if (!Number.isFinite(+app) || +app <= Date.now()) {
      a.setError("Application deadline must be in the future.");
      return;
    }
    if (!Number.isFinite(+delivery) || +delivery <= +app) {
      a.setError("Delivery deadline must be after the application deadline.");
      return;
    }
    const body: ProjectInput = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      budget: Number(form.budget),
      currency: form.currency.toUpperCase(),
      application_deadline: app.toISOString(),
      delivery_deadline: delivery.toISOString(),
    };
    const saved = await a.run(() =>
      existing
        ? projectsApi.update(existing.id, body)
        : projectsApi.create(body),
    );
    if (saved) nav(`/client/projects/${saved.id}`);
  }
  return (
    <form className="project form brief-form" onSubmit={submit}>
      <h2>Project brief</h2>
      <label>
        Project title
        <input
          maxLength={200}
          required
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
      </label>
      <label>
        Category
        <input
          required
          maxLength={100}
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        />
      </label>
      <label>
        Description
        <textarea
          required
          rows={6}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </label>
      <h2>Budget and schedule</h2>
      <div className="form-grid">
        <label>
          Budget
          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            value={form.budget}
            onChange={(e) => setForm({ ...form, budget: e.target.value })}
          />
        </label>
        <label>
          Currency
          <input
            required
            pattern="[A-Za-z]{3}"
            maxLength={3}
            value={form.currency}
            onChange={(e) => setForm({ ...form, currency: e.target.value })}
          />
        </label>
        <label>
          Application deadline
          <input
            type="datetime-local"
            required
            value={form.application_deadline}
            onChange={(e) =>
              setForm({ ...form, application_deadline: e.target.value })
            }
          />
        </label>
        <label>
          Delivery deadline
          <input
            type="datetime-local"
            required
            value={form.delivery_deadline}
            onChange={(e) =>
              setForm({ ...form, delivery_deadline: e.target.value })
            }
          />
        </label>
      </div>
      <fieldset>
        <legend>Required skills ({form.skill_ids.length} selected)</legend>
        <div className="add-project-skill">
          <label>
            Add a skill
            <input
              type="text"
              placeholder="Enter a skill name"
              maxLength={100}
              disabled={skillAction.busy || a.busy}
              value={skillName}
              onChange={(e) => {
                setSkillName(e.target.value);
                setAdded(null);
                skillAction.setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void addSkill();
                }
              }}
            />
          </label>
          <Button
            variant="outline"
            disabled={!skillName.trim() || skillAction.busy || a.busy}
            onClick={() => void addSkill()}
          >
            <Plus size={18} />
            {skillAction.busy ? "Adding..." : "Add skill"}
          </Button>
        </div>
        <Notice
          error={skillAction.error}
          success={
            added && form.skill_ids.includes(added.id)
              ? added.name + " selected."
              : null
          }
        />
        <div className="skill-list">
          {catalog.map((s) => (
            <label className="check" key={s.id}>
              <input
                type="checkbox"
                checked={form.skill_ids.includes(s.id)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    skill_ids: e.target.checked
                      ? [...form.skill_ids, s.id]
                      : form.skill_ids.filter((x) => x !== s.id),
                  })
                }
              />
              {s.name}
            </label>
          ))}
        </div>
        {!catalog.length && <p>Add the first skill using the field above.</p>}
      </fieldset>
      <Notice error={a.error} />
      <Submit busy={a.busy || skillAction.busy}>
        {existing ? "Save changes" : "Publish project"}
      </Submit>
    </form>
  );
}
export function ProjectEditor() {
  const { id } = useParams();
  const edit = Boolean(id),
    { user } = useAuth();
  const p = useQuery("edit-" + id, (s) => projectsApi.get(Number(id), s), edit),
    skills = useQuery("skills", () => profileApi.skills());
  return (
    <>
      <Heading
        title={edit ? "Edit project" : "Publish a project"}
        description="Set clear expectations and deadlines for your next collaboration."
      />
      {edit ? (
        <QueryView query={p}>
          {(item) =>
            item.client_id !== user?.id || !applicationsOpen(item) ? (
              <Empty title="This project cannot be edited" />
            ) : (
              <QueryView query={skills}>
                {(rows) => (
                  <ProjectForm key={item.id} existing={item} skills={rows} />
                )}
              </QueryView>
            )
          }
        </QueryView>
      ) : (
        <QueryView query={skills}>
          {(rows) => <ProjectForm skills={rows} />}
        </QueryView>
      )}
    </>
  );
}
export function ProjectDetails() {
  const { id, role } = useParams(),
    { user } = useAuth(),
    nav = useNavigate();
  const p = useQuery("project-" + id, (s) => projectsApi.get(Number(id), s)),
    a = useAction();
  const confirm = useConfirm();

  // Check if the current user is using the freelancer role.
  const isFreelancer =
    role === "freelancer" && user?.role.includes("freelancer") === true;

  // Get the current user's actual profile information.
  const viewer = useQuery(
    "detail-profile-" + user?.account_id,
    (s) => profileApi.me(s),
    isFreelancer,
  );

  // Get the freelancer's previous proposals.
  const myProposals = useQuery(
    "detail-proposals-" + id + "-" + user?.account_id,
    (s) => proposalsApi.mine(s),
    isFreelancer,
  );

  const applicants = useQuery(
    "hired-" + id,
    (s) => proposalsApi.list(Number(id), s),
    role === "client" &&
      p.data?.client_id === user?.id &&
      !!p.data &&
      ["in_progress", "completed"].includes(p.data.status) &&
      !p.data.accepted_proposal,
  );
  useDeadlines([p.data ?? undefined]);
  if (
    role === "freelancer" &&
    !p.loading &&
    !p.data &&
    p.error ===
      "This project is no longer available. It may have closed or been removed."
  ) {
    return (
      <>
        <Heading
          title="Project no longer available"
          description="It may have closed while you were browsing. Try refreshing your project list."
        />
        <div className="actions">
          <LinkButton to="/freelancer/discover">Browse projects</LinkButton>
          <LinkButton to="/freelancer/matches" outline>
            AI matches
          </LinkButton>
        </div>
      </>
    );
  }
  return (
    <QueryView query={p}>
      {(project) => {
        const mine = myProposals.data?.find(
          (row) => row.project_id === project.id,
        );
        const item = {
          ...project,
          my_proposal: project.my_proposal ?? mine,
          accepted_proposal:
            project.accepted_proposal ??
            (mine?.status === "accepted"
              ? mine
              : applicants.data?.find((row) => row.status === "accepted")),
        };
        const own = item.client_id === user?.id && role === "client",
          hired =
            item.accepted_proposal?.freelancer_id === user?.id &&
            role === "freelancer",
          inProgress = item.status === "in_progress",
          finished = item.status === "completed",
          open = applicationsOpen(item);

        // Display the application button based on freelancer eligibility.
        function renderApplyButton() {
          // Only freelancers can apply.
          if (!isFreelancer) {
            return null;
          }

          // Wait until the required information is loaded.
          if (viewer.loading || myProposals.loading) {
            return <Button disabled>Checking eligibility...</Button>;
          }

          // Do not allow applications if the API requests fail.
          if (
            viewer.error ||
            myProposals.error ||
            !viewer.data ||
            !myProposals.data
          ) {
            return (
              <Button
                variant="outline"
                onClick={() => {
                  viewer.refresh();
                  myProposals.refresh();
                }}
              >
                Retry eligibility check
              </Button>
            );
          }

          // Freelancers cannot apply to their own projects.
          if (item.client_id === viewer.data.id) {
            return (
              <Button disabled>You cannot apply to your own project</Button>
            );
          }

          // Search for an existing proposal for this project.
          const previousProposal = myProposals.data.find(
            (proposal) => proposal.project_id === item.id,
          );

          // If the freelancer already applied, display the proposal status.
          if (previousProposal) {
            return <Badge status={previousProposal.status} />;
          }

          // Prevent applications after the deadline or project closure.
          if (!open) {
            return <Button disabled>Applications closed</Button>;
          }

          // The freelancer is eligible to apply.
          return (
            <LinkButton to={`/freelancer/projects/${item.id}/apply`}>
              Apply now
            </LinkButton>
          );
        }

        async function chat() {
          const freelancer_id = own
            ? item.accepted_proposal?.freelancer_id
            : user?.id;
          if (!freelancer_id) return;
          const c = await a.run(() => chatApi.create(item.id, freelancer_id!));
          if (c) nav(`/${role}/messages/${c.id}`);
        }
        return (
          <>
            <Heading title={item.title} description={item.category} />
            <div className="project details">
              <div className="spread">
                <Badge status={effectiveStatus(item)} />
                <Countdown
                  deadline={item.application_deadline}
                  status={item.status}
                />
              </div>
              <div className="spread">
                <strong className="price large">
                  {money(item.budget, item.currency)}
                </strong>
                {item.client && (
                  <span className="person">
                    <Avatar user={item.client} />
                    {fullName(item.client)}
                  </span>
                )}
              </div>
              <p className="preserve">{item.description}</p>
              <Tags skills={item.skills || []} />
              <div className="form-grid">
                <div>
                  <small>Application deadline</small>
                  <p>{dateTime(item.application_deadline)}</p>
                </div>
                <div>
                  <small>Delivery deadline</small>
                  <p>{dateTime(item.delivery_deadline)}</p>
                </div>
              </div>
              {applicants.error && (
                <div className="spread">
                  <Notice error={applicants.error} />
                  <Button variant="outline" onClick={applicants.refresh}>
                    Retry hiring details
                  </Button>
                </div>
              )}
              <Notice error={a.error} success={a.success} />
              <div className="actions">
                {own && open && (
                  <>
                    <Button
                      variant="outline"
                      disabled={a.busy}
                      onClick={async () => {
                        const accepted = await confirm({
                          title: "Close applications now?",
                          message:
                            "Freelancers will no longer be able to apply. You can still review existing proposals and use AI matching.",
                          confirmLabel: "Close applications",
                        });
                        if (!accepted) return;
                        const result = await a.run(
                          () => projectsApi.closeApplications(item.id),
                          "Applications are closed. You can now review proposals and use AI matching.",
                        );
                        if (result) p.refresh();
                      }}
                    >
                      Close applications
                    </Button>
                    <LinkButton to={`/client/projects/${id}/edit`} outline>
                      Edit project
                    </LinkButton>
                    <LinkButton
                      to={`/client/projects/${id}/applicants`}
                      outline
                    >
                      View applicants ({item.proposal_count ?? "–"})
                    </LinkButton>
                    <Button
                      variant="danger"
                      disabled={a.busy}
                      onClick={async () => {
                        const accepted = await confirm({
                          title: "Delete this project?",
                          message: "This action cannot be undone.",
                          confirmLabel: "Delete project",
                          danger: true,
                        });
                        if (accepted)
                          void a.run(async () => {
                            await projectsApi.delete(item.id);
                            nav("/client/projects");
                          });
                      }}
                    >
                      Delete
                    </Button>
                  </>
                )}
                {own && effectiveStatus(item) === "applications_closed" && (
                  <LinkButton to={`/client/projects/${id}/applicants`}>
                    Review applicants
                  </LinkButton>
                )}

                {renderApplyButton()}

                {(own || hired) && (inProgress || finished) && (
                  <LinkButton to={`/${role}/projects/${id}/workspace`}>
                    Project workspace
                  </LinkButton>
                )}
                {((own && item.accepted_proposal) ||
                  (role === "freelancer" &&
                    item.my_proposal &&
                    item.my_proposal.status !== "withdrawn")) && (
                  <Button
                    variant="outline"
                    disabled={a.busy}
                    onClick={() => void chat()}
                  >
                    <MessageCircle size={16} /> Chat
                  </Button>
                )}
              </div>
              {open && own && (
                <div className="hint">
                  AI recommendations become available when applications close.
                </div>
              )}
              {finished && (
                <div className="hint">
                  This project is completed. Visit the workspace to review your
                  collaboration.
                </div>
              )}
            </div>
          </>
        );
      }}
    </QueryView>
  );
}
// CS-56: Proposal submission form
export function Apply() {
  const { id } = useParams(),
    { user } = useAuth(),
    nav = useNavigate(),
    p = useQuery("apply-" + id, (s) => projectsApi.get(Number(id), s)),
    a = useAction();
  const myProposals = useQuery("apply-proposals-" + id, (s) =>
    proposalsApi.mine(s),
  );

  // Get the actual profile ID to prevent applying to own projects.
  const viewer = useQuery(
    "apply-profile-" + user?.account_id,
    (s) => profileApi.me(s),
    Boolean(user),
  );

  const alreadyApplied =
    myProposals.data?.some((proposal) => proposal.project_id === Number(id)) ??
    false;
  const [letter, setLetter] = useState("");
  const [price, setPrice] = useState("");
  const [days, setDays] = useState("");

  useDeadlines([p.data ?? undefined]);

  return (
    <QueryView query={p}>
      {(item) => {
        // Check why the freelancer cannot apply.
        let eligibilityError = "";

        if (!user || !user.role.includes("freelancer")) {
          eligibilityError = "Only freelancers can apply.";
        } else if (viewer.loading || myProposals.loading) {
          eligibilityError = "Checking application eligibility...";
        } else if (
          viewer.error ||
          myProposals.error ||
          !viewer.data ||
          !myProposals.data
        ) {
          eligibilityError = "Unable to verify application eligibility.";
        } else if (item.client_id === viewer.data.id) {
          eligibilityError = "You cannot apply to your own project.";
        } else if (item.my_proposal || alreadyApplied) {
          eligibilityError = "You already applied to this project.";
        } else if (!applicationsOpen(item)) {
          eligibilityError = "Applications are closed.";
        }

        // The freelancer can apply only if there is no eligibility error.
        const allowed = eligibilityError === "";

        async function submit(e: FormEvent) {
          e.preventDefault();

          if (a.busy) return;

          if (!applicationsOpen(item)) {
            a.setError("Applications are closed.");
            return;
          }

          if (!allowed) {
            a.setError("You cannot apply to this project.");
            return;
          }

          if (!letter.trim()) {
            a.setError("Proposal message is required.");
            return;
          }

          const proposedPrice = Number(price);
          const duration = Number(days);

          if (
            !Number.isFinite(proposedPrice) ||
            proposedPrice < 0.01 ||
            proposedPrice > 9999999999.99
          ) {
            a.setError("Please enter a valid proposed price.");
            return;
          }

          if (
            !Number.isInteger(duration) ||
            duration <= 0 ||
            duration > 2147483647
          ) {
            a.setError("Duration must be a positive whole number.");
            return;
          }

          const r = await a.run(() =>
            proposalsApi.create(item.id, {
              cover_letter: letter.trim(),
              proposed_price: proposedPrice,
              estimated_duration_days: duration,
            }),
          );

          if (r) {
            nav("/freelancer/proposals");
          }
        }

        return (
          <>
            <Heading title="Submit a proposal" description={item.title} />

            <form className="project form bid-form" onSubmit={submit}>
              <div className="spread">
                <strong>
                  Project budget {money(item.budget, item.currency)}
                </strong>
                <Countdown
                  deadline={item.application_deadline}
                  status={item.status}
                />
              </div>
              <section className="proposal-brief" aria-labelledby="proposal-brief-title">
                <h2 id="proposal-brief-title">Project brief</h2>
                <p className="preserve">{item.description}</p>
                <div className="form-grid">
                  <div>
                    <small>Category</small>
                    <p>{item.category}</p>
                  </div>
                  <div>
                    <small>Delivery deadline</small>
                    <p>{dateTime(item.delivery_deadline)}</p>
                  </div>
                </div>
                {item.skills.length > 0 && (
                  <div>
                    <small>Required skills</small>
                    <div className="tags">
                      {item.skills.map((skill) => (
                        <span key={skill.id}>{skill.name}</span>
                      ))}
                    </div>
                  </div>
                )}
              </section>
              {/* Display the reason why the freelancer cannot apply. */}
              {viewer.loading || myProposals.loading ? (
                <p role="status">{eligibilityError}</p>
              ) : (
                !allowed && <Notice error={eligibilityError} />
              )}
              {(viewer.error || myProposals.error) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    viewer.refresh();
                    myProposals.refresh();
                  }}
                >
                  Retry eligibility check
                </Button>
              )}

              <fieldset disabled={!allowed || a.busy}>
                <label>
                  Proposal message
                  <textarea
                    id="proposal-message"
                    required
                    rows={6}
                    value={letter}
                    placeholder="Explain your relevant experience, how you would approach this project, and what makes you a good fit."
                    aria-describedby="proposal-message-help"
                    onChange={(e) => {
                      setLetter(e.target.value);
                      a.setError("");
                    }}
                  />
                  <small id="proposal-message-help">
                    Personalize your message to the project brief. Avoid sharing
                    sensitive information.
                  </small>
                </label>

                <label>
                  Proposed price ({item.currency})
                  <input
                    required
                    type="number"
                    min="0.01"
                    max="9999999999.99"
                    step="0.01"
                    value={price}
                    onChange={(e) => {
                      setPrice(e.target.value);
                      a.setError("");
                    }}
                  />
                </label>

                <label>
                  Estimated duration (days)
                  <input
                    required
                    type="number"
                    min={1}
                    max={2147483647}
                    step={1}
                    value={days}
                    onChange={(e) => {
                      setDays(e.target.value);
                      a.setError("");
                    }}
                  />
                </label>
              </fieldset>

              <Notice error={a.error} />

              <Button type="submit" disabled={!allowed || a.busy}>
                {a.busy ? "Submitting..." : "Submit proposal"}
              </Button>
            </form>
          </>
        );
      }}
    </QueryView>
  );
}
