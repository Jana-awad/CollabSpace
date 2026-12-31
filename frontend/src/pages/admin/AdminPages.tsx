import { Users, FolderKanban, Layers } from "lucide-react";
import { useDeadlines } from "../../hooks/useDeadlines";
import { useState, type FormEvent } from "react";
import { adminApi } from "../../api/admin";
import { useQuery } from "../../hooks/useQuery";
import { useAction } from "../../hooks/useAction";
import { useConfirm } from "../../context/ConfirmContext";
import {
  Heading,
  QueryView,
  Empty,
  Avatar,
  Badge,
  Button,
  Notice,
  Pagination,
  LinkButton,
  Submit,
} from "../../components/common/UI";
import {
  effectiveStatus,
  fullName,
  label,
  money,
  dateTime,
} from "../../utils/format";
export function AdminDashboard() {
  const q = useQuery("admin-stats", (s) => adminApi.stats(s));
  return (
    <>
      <Heading
        title="Platform administration"
        description="Monitor marketplace users, projects and collaborations."
      />
      <QueryView query={q}>
        {(stats) => (
          <div className="grid stats">
            {Object.entries(stats).map(([k, v]) => (
              <article className="project" key={k}>
                <small>{label(k.replace("_count", ""))}</small>
                <h2>{v}</h2>
              </article>
            ))}
          </div>
        )}
      </QueryView>
      <div className="grid">
        {[
          ["users", "Manage users", "Search marketplace accounts."],
          [
            "projects",
            "Project moderation",
            "Review and cancel inappropriate projects.",
          ],
          [
            "skills",
            "Skill catalog",
            "Maintain shared project and profile skills.",
          ],
        ].map(([path, title, desc]) => (
          <article className="project admin-tool" key={path}>
            <div className="mark">
              {path === "users" ? (
                <Users />
              ) : path === "projects" ? (
                <FolderKanban />
              ) : (
                <Layers />
              )}
            </div>
            <h3>{title}</h3>
            <p>{desc}</p>
            <LinkButton to={`/admin/${path}`} outline>
              Open {path}
            </LinkButton>
          </article>
        ))}
      </div>
    </>
  );
}
export function AdminUsers() {
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState(""),
    [role, setRole] = useState(""),
    [page, setPage] = useState(1),
    q = useQuery("admin-users-" + JSON.stringify([filter, role, page]), (s) =>
      adminApi.users(
        { search: filter, role: role || undefined, page, limit: 15 },
        s,
      ),
    );
  return (
    <>
      <Heading
        title="Users"
        description="Search marketplace accounts and view their roles."
      />
      <form
        className="project filters"
        onSubmit={(e) => {
          e.preventDefault();
          setFilter(search);
          setPage(1);
        }}
      >
        <label>
          Search
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or email"
          />
        </label>
        <label>
          Role
          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="client">Client</option>
            <option value="freelancer">Freelancer</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <Button type="submit">Search</Button>
      </form>
      <QueryView query={q}>
        {(d) => (
          <>
            {d.items.length ? (
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Users"
              >
                <table>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Email</th>
                      <th>Roles</th>
                      <th>Verified</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.items.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <div className="person">
                            <Avatar user={u} />
                            {fullName(u)}
                          </div>
                        </td>
                        <td>{u.email}</td>
                        <td>
                          {u.role.map((r) => (
                            <Badge key={r} status={r} />
                          ))}
                        </td>
                        <td>{u.is_verified ? "Yes" : "No"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty title="No matching users" />
            )}
            <Pagination
              page={page}
              total={d.total}
              limit={d.limit}
              setPage={setPage}
            />
          </>
        )}
      </QueryView>
    </>
  );
}
export function AdminProjects() {
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(1),
    a = useAction(),
    confirm = useConfirm(),
    q = useQuery(
      "admin-projects-" + JSON.stringify([filter, status, page]),
      (s) =>
        adminApi.projects(
          { search: filter, status: status || undefined, page, limit: 15 },
          s,
        ),
    );
  useDeadlines(
    q.data?.items.map((project) => ({
      ...project,
      skills: [],
    })),
  );
  return (
    <>
      <Heading
        title="Project moderation"
        description="Review project details and cancel inappropriate projects."
      />
      <form
        className="project filters"
        onSubmit={(e) => {
          e.preventDefault();
          setFilter(search);
          setPage(1);
        }}
      >
        <label>
          Search
          <input value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            {[
              "open",
              "applications_closed",
              "in_progress",
              "completed",
              "cancelled",
            ].map((s) => (
              <option value={s} key={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">Search</Button>
      </form>
      <Notice error={a.error} success={a.success} />
      <QueryView query={q}>
        {(d) => (
          <>
            {d.items.length ? (
              <div className="stack">
                {d.items.map((p) => (
                  <article className="project catalog" key={p.id}>
                    <div className="spread">
                      <h3>{p.title}</h3>
                      <Badge
                        status={effectiveStatus({ ...p, skills: [] })}
                      />{" "}
                    </div>
                    <p>{p.description}</p>
                    <p>
                      <strong>Project owner: </strong>
                      {p.client_first_name} {p.client_last_name}
                    </p>
                    <p>
                      <strong>Category: </strong>
                      {p.category}
                    </p>
                    <p>
                      {money(p.budget, p.currency)} · Application deadline{" "}
                      {dateTime(p.application_deadline)}
                    </p>
                    {["open", "applications_closed"].includes(p.status) && (
                      <Button
                        variant="danger"
                        disabled={a.busy}
                        onClick={async () => {
                          const accepted = await confirm({
                            title: "Cancel this project?",
                            message:
                              "The project will no longer accept applications.",
                            confirmLabel: "Cancel project",
                            danger: true,
                          });
                          if (accepted)
                            void a.run(async () => {
                              await adminApi.cancel(p.id);
                              q.refresh();
                            }, "Project cancelled.");
                        }}
                      >
                        Cancel project
                      </Button>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <Empty title="No matching projects" />
            )}
            <Pagination
              page={page}
              total={d.total}
              limit={d.limit}
              setPage={setPage}
            />
          </>
        )}
      </QueryView>
    </>
  );
}
export function AdminSkills() {
  const q = useQuery("admin-skills", (s) => adminApi.skills(s));

  const a = useAction();
  const confirm = useConfirm();

  const [name, setName] = useState("");
  const [editing, setEditing] = useState<number | null>(null);

  // CREATE OR EDIT SKILL
  async function submit(e: FormEvent) {
    e.preventDefault();

    if (!name.trim()) {
      a.setError("Enter a skill name.");
      return;
    }

    const result = await a.run(() =>
      editing !== null
        ? adminApi.editSkill(editing, name.trim())
        : adminApi.addSkill(name.trim()),
    );

    if (result) {
      setName("");
      setEditing(null);
      q.refresh();
    }
  }

  // DELETE SKILL
  async function deleteSkill(id: number) {
    const confirmed = await confirm({
      title: "Delete this skill?",
      message: "This action cannot be undone.",
      confirmLabel: "Delete skill",
      danger: true,
    });

    if (!confirmed) return;

    await a.run(async () => {
      await adminApi.deleteSkill(id);

      if (editing === id) {
        setEditing(null);
        setName("");
      }

      q.refresh();
    }, "Skill deleted successfully.");
  }

  return (
    <>
      <Heading
        title="Skill catalog"
        description="Manage shared skills used in freelancer profiles and projects."
      />

      <form className="project form" onSubmit={submit}>
        <label>
          {editing !== null ? "Edit skill" : "New skill"}

          <input
            required
            maxLength={100}
            value={name}
            disabled={a.busy}
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <Notice error={a.error} success={a.success} />

        <div className="actions">
          <Submit busy={a.busy}>
            {editing !== null ? "Save changes" : "Add skill"}
          </Submit>

          {editing !== null && (
            <Button
              variant="outline"
              disabled={a.busy}
              onClick={() => {
                setEditing(null);
                setName("");
              }}
            >
              Cancel
            </Button>
          )}
        </div>
      </form>

      <QueryView query={q}>
        {(rows) =>
          rows.length ? (
            <div className="project catalog">
              {rows.map((skill) => (
                <div className="spread" key={skill.id}>
                  <strong>{skill.name}</strong>

                  <div className="actions">
                    <Button
                      variant="outline"
                      disabled={a.busy}
                      onClick={() => {
                        setEditing(skill.id);
                        setName(skill.name);
                      }}
                    >
                      Edit
                    </Button>

                    <Button
                      variant="danger"
                      disabled={a.busy}
                      onClick={() => void deleteSkill(skill.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Skill catalog is empty" />
          )
        }
      </QueryView>
    </>
  );
}
