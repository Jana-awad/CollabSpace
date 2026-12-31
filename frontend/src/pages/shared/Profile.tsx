import {
  Artwork,
  TalentActions,
  Samples,
} from "../../components/common/Artwork";
import { useState, type FormEvent } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { profileApi, type ProfileInput } from "../../api/profiles";
import { useAuth } from "../../context/AuthContext";
import { useQuery } from "../../hooks/useQuery";
import { useAction } from "../../hooks/useAction";
import { useConfirm } from "../../context/ConfirmContext";
import {
  Avatar,
  Badge,
  Button,
  Empty,
  Heading,
  LinkButton,
  Notice,
  Pagination,
  QueryView,
  Stars,
  Submit,
} from "../../components/common/UI";
import { fullName, safeUrl, label, dateTime } from "../../utils/format";
import type {
  Profile,
  PortfolioItem,
  Skill,
  Proficiency,
  Availability,
  UserInfo,
  PublicUser,
} from "../../types";
import { uploadImage } from "../../api/uploads";
type ProfileDetails = PublicUser & Partial<Profile>;
function PortfolioForm({
  item,
  onSaved,
  onCancel,
}: {
  item?: PortfolioItem;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const a = useAction(),
    [title, setTitle] = useState(item?.title || ""),
    [description, setDescription] = useState(item?.description || ""),
    [projectUrl, setProjectUrl] = useState(item?.project_url || ""),
    [imageUrl, setImageUrl] = useState(item?.image_url || "");

  async function handleImageUpload(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      a.setError("Image must not exceed 5 MB.");
      return;
    }

    await a.run(async () => {
      const url = await uploadImage(file);

      setImageUrl(url);
    }, "Image uploaded. Save portfolio item to apply changes.");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (a.busy) return;
    if (!title.trim() || !description.trim()) {
      a.setError("Title and description are required.");
      return;
    }
    if (
      (projectUrl && !safeUrl(projectUrl)) ||
      (imageUrl && !safeUrl(imageUrl))
    ) {
      a.setError("Use an http or https URL.");
      return;
    }
    const body = {
      title: title.trim(),
      description: description.trim(),
      project_url: projectUrl.trim() || null,
      image_url: imageUrl.trim() || null,
    };
    const result = await a.run(() =>
      item
        ? profileApi.portfolios.update(item.id, body)
        : profileApi.portfolios.create(body),
    );
    if (result) onSaved();
  }
  return (
    <form className="project form" onSubmit={submit}>
      <h3>{item ? "Edit portfolio item" : "Add portfolio item"}</h3>
      <label>
        Title
        <input
          maxLength={150}
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        Description
        <textarea
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <label>
        Project URL
        <input
          type="url"
          placeholder="https://"
          value={projectUrl}
          onChange={(e) => setProjectUrl(e.target.value)}
        />
        <small>
          Link to the live project, repository or case study. Leave blank to use
          the portfolio detail page.
        </small>
      </label>
      <label>
        Portfolio image
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={a.busy}
          onChange={(e) => {
            const file = e.target.files?.[0];

            if (file) {
              void handleImageUpload(file);
            }

            e.target.value = "";
          }}
        />
        <small>JPEG, PNG or WebP. Maximum 5 MB.</small>
      </label>

      {safeUrl(imageUrl) && (
        <>
          <Artwork
            item={{
              title: title || "Portfolio image preview",
              image_url: imageUrl,
              project_url: projectUrl,
              description,
            }}
          />

          <Button
            type="button"
            variant="outline"
            disabled={a.busy}
            onClick={() => setImageUrl("")}
          >
            Remove image
          </Button>
        </>
      )}
      <Notice error={a.error} success={a.success} />
      <div className="actions">
        <Submit busy={a.busy}>Save</Submit>
        <Button
          type="button"
          variant="outline"
          disabled={a.busy}
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Portfolio({
  profile,
  editable = false,
  refresh,
}: {
  profile: ProfileDetails;
  editable?: boolean;
  refresh?: () => void;
}) {
  const [editing, setEditing] = useState<PortfolioItem | "new" | null>(null),
    a = useAction();
  const confirm = useConfirm();
  return (
    <>
      <div className="spread">
        <h2>Portfolio ({profile.portfolio_items?.length ?? 0})</h2>
        {editable && (
          <Button disabled={!!editing} onClick={() => setEditing("new")}>
            Add portfolio item
          </Button>
        )}
      </div>
      <Notice error={a.error} />
      {editing && (
        <PortfolioForm
          key={editing === "new" ? "new" : editing.id}
          item={editing === "new" ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh?.();
          }}
        />
      )}
      {profile.portfolio_items?.length ? (
        <Samples
          items={profile.portfolio_items}
          owner={editable}
          controls={
            editable
              ? (p) => (
                  <div className="actions">
                    <Button
                      variant="outline"
                      disabled={!!editing || a.busy}
                      onClick={() => setEditing(p)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="danger"
                      disabled={a.busy || !!editing}
                      onClick={async () => {
                        const accepted = await confirm({
                          title: "Delete this portfolio item?",
                          message: "This action cannot be undone.",
                          confirmLabel: "Delete item",
                          danger: true,
                        });
                        if (accepted)
                          void a.run(async () => {
                            await profileApi.portfolios.delete(p.id);
                            refresh?.();
                          });
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                )
              : undefined
          }
        />
      ) : (
        <Empty title="No portfolio items" />
      )}
    </>
  );
}

function SkillEditor({
  profile,
  skills,
}: {
  profile: ProfileDetails;
  skills: Skill[];
}) {
  const a = useAction();

  const [term, setTerm] = useState("");
  const [catalog, setCatalog] = useState(skills);

  const [newSkill, setNewSkill] = useState("");

  const [selected, setSelected] = useState<Record<number, Proficiency>>(
    Object.fromEntries(
      (profile.skills || []).map((s) => [
        s.skill_id,
        s.proficiency_level || "beginner",
      ]),
    ),
  );

  // CREATE OR REUSE A SKILL
  async function addSkill() {
    const name = newSkill.trim();

    if (!name) {
      a.setError("Please enter a skill name.");
      return;
    }

    await a.run(async () => {
      const skill = await profileApi.createSkill(name);

      // Add skill to the catalog if it does not already exist
      setCatalog((previous) => {
        if (previous.some((s) => s.id === skill.id)) {
          return previous;
        }

        return [...previous, skill];
      });

      // Select the skill automatically
      setSelected((previous) => ({
        ...previous,
        [skill.id]: previous[skill.id] || "beginner",
      }));

      setNewSkill("");
      setTerm("");
    }, "Skill added to your selection.");
  }

  // SAVE PERSONAL SKILLS
  async function saveSkills(e: FormEvent) {
    e.preventDefault();

    await a.run(async () => {
      const data = Object.entries(selected).map(([id, level]) => ({
        skill_id: Number(id),
        proficiency_level: level,
      }));

      await profileApi.setSkills(data);
    }, "Skills saved successfully.");
  }

  return (
    <form className="project skill-editor" onSubmit={saveSkills}>
      <h2>Your skills</h2>

      {/* Create a new skill */}
      <div className="spread">
        <input
          aria-label="New skill"
          placeholder="Enter a new skill"
          maxLength={100}
          value={newSkill}
          onChange={(e) => setNewSkill(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void addSkill();
            }
          }}
        />

        <Button type="button" disabled={a.busy} onClick={() => void addSkill()}>
          Add skill
        </Button>
      </div>

      {/* Display available skills */}
      <div className="spread">
        <label>
          Filter skills
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
        </label>
        <strong>{Object.keys(selected).length} selected</strong>
      </div>
      {term &&
        !catalog.some((s) =>
          s.name.toLowerCase().includes(term.trim().toLowerCase()),
        ) && <p>No matching skills.</p>}
      {catalog
        .filter((s) => s.name.toLowerCase().includes(term.trim().toLowerCase()))
        .map((s) => (
          <div className="spread" key={s.id}>
            <label className="check">
              <input
                type="checkbox"
                checked={s.id in selected}
                onChange={(e) => {
                  if (e.target.checked) {
                    setSelected({
                      ...selected,
                      [s.id]: "beginner",
                    });
                  } else {
                    const updated = { ...selected };

                    delete updated[s.id];

                    setSelected(updated);
                  }
                }}
              />

              {s.name}
            </label>

            {/* Display proficiency if skill is selected */}
            {s.id in selected && (
              <select
                aria-label={s.name + " proficiency"}
                value={selected[s.id]}
                onChange={(e) =>
                  setSelected({
                    ...selected,
                    [s.id]: e.target.value as Proficiency,
                  })
                }
              >
                {["beginner", "intermediate", "advanced"].map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}

      {catalog.length === 0 && <p>No skills in the catalog yet.</p>}

      <Notice error={a.error} success={a.success} />

      <Submit busy={a.busy}>Save skills</Submit>
    </form>
  );
}

function ProfileForm({ profile }: { profile: UserInfo }) {
  const { setSession } = useAuth();
  const a = useAction();

  const [savedProfile, setSavedProfile] = useState(profile);

  const [form, setForm] = useState({
    first_name: profile.first_name,
    last_name: profile.last_name,
    profile_image_url: profile.profile_image_url || "",
    bio: profile.bio || "",
    professional_title: profile.professional_title || "",
    years_of_experience: String(profile.years_of_experience ?? 0),
    availability_status: profile.availability_status || "available",
  });

  const freelancer = profile.role.includes("freelancer");
  async function handleImageUpload(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      a.setError("Image must not exceed 5 MB.");
      return;
    }

    await a.run(async () => {
      const imageUrl = await uploadImage(file);

      setForm((previous) => ({
        ...previous,
        profile_image_url: imageUrl,
      }));
    }, "Image uploaded. Save profile to apply changes.");
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (a.busy) return;
    // Validate required names
    if (!form.first_name.trim() || !form.last_name.trim()) {
      a.setError("First name and last name are required.");
      return;
    }

    // Validate image URL
    if (
      form.profile_image_url.trim() &&
      !safeUrl(form.profile_image_url.trim())
    ) {
      a.setError("Enter a valid profile image URL.");
      return;
    }

    // Fields shared between clients and freelancers
    const body: ProfileInput = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      profile_image_url: form.profile_image_url.trim() || null,
      bio: form.bio.trim() || null,
    };

    // Professional fields for freelancers only
    if (freelancer) {
      const years = Number(form.years_of_experience);

      if (
        !form.years_of_experience.trim() ||
        !Number.isInteger(years) ||
        years < 0
      ) {
        a.setError("Enter valid years of experience.");
        return;
      }

      body.professional_title = form.professional_title.trim() || null;

      body.years_of_experience = years;

      body.availability_status = form.availability_status as Availability;
    }

    // Update profile through the backend API
    await a.run(async () => {
      const updated = await profileApi.update(body);

      setSavedProfile(updated);
      setSession({ user: updated });
    }, "Profile updated successfully.");
  }
  return (
    <form className="project form" onSubmit={submit}>
      <div className="person">
        <Avatar
          user={{
            ...savedProfile,
            profile_image_url: form.profile_image_url || null,
          }}
        />
        <div>
          <h2>{fullName(savedProfile)}</h2>
          {savedProfile.is_verified && <Badge status="verified" />}
        </div>
      </div>
      <div className="form-grid">
        <label>
          First name
          <input
            required
            maxLength={100}
            value={form.first_name}
            onChange={(e) => setForm({ ...form, first_name: e.target.value })}
          />
        </label>
        <label>
          Last name
          <input
            required
            maxLength={100}
            value={form.last_name}
            onChange={(e) => setForm({ ...form, last_name: e.target.value })}
          />
        </label>
      </div>
      <label>
        Email
        <input disabled value={savedProfile.email} />
      </label>
      <label>
        Profile picture
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={a.busy}
          onChange={(e) => {
            const file = e.target.files?.[0];

            if (file) {
              void handleImageUpload(file);
            }

            e.target.value = "";
          }}
        />
        <small>JPEG, PNG or WebP. Maximum 5 MB.</small>
      </label>

      {form.profile_image_url && (
        <Button
          type="button"
          variant="outline"
          disabled={a.busy}
          onClick={() =>
            setForm((previous) => ({
              ...previous,
              profile_image_url: "",
            }))
          }
        >
          Remove profile picture
        </Button>
      )}
      <label>
        Bio
        <textarea
          value={form.bio}
          onChange={(e) => setForm({ ...form, bio: e.target.value })}
        />
      </label>
      {freelancer && (
        <>
          <label>
            Professional title
            <input
              maxLength={150}
              value={form.professional_title}
              onChange={(e) =>
                setForm({ ...form, professional_title: e.target.value })
              }
            />
          </label>
          <div className="form-grid">
            <label>
              Years of experience
              <input
                type="number"
                min={0}
                step={1}
                value={form.years_of_experience}
                onChange={(e) =>
                  setForm({ ...form, years_of_experience: e.target.value })
                }
              />
            </label>
            <label>
              Availability
              <select
                value={form.availability_status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    availability_status: e.target.value as Availability,
                  })
                }
              >
                {["available", "busy", "unavailable"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}
      <Notice error={a.error} success={a.success} />
      <Submit busy={a.busy}>Save profile</Submit>
    </form>
  );
}

function ReviewsList({ profile }: { profile: ProfileDetails }) {
  return (
    <>
      <h2>
        Reviews{" "}
        {profile.average_rating != null && (
          <small>· {Number(profile.average_rating).toFixed(1)} / 5</small>
        )}
      </h2>
      {profile.reviews?.length ? (
        <div className="stack">
          {profile.reviews.map((r) => (
            <article className="project" key={r.id}>
              <div className="spread">
                <strong>{fullName(r.reviewer)}</strong>
                <Stars rating={r.rating} />
              </div>
              <p>{r.comment || "No written comment."}</p>
              <small>{dateTime(r.created_at)}</small>
            </article>
          ))}
        </div>
      ) : (
        <Empty title="No reviews yet" />
      )}
    </>
  );
}

export function MyProfile() {
  const { role } = useParams();

  // Retrieve the authenticated user's profile
  const q = useQuery("my-profile", (s) => profileApi.me(s));
  const portfolio = useQuery(
    "my-portfolio",
    (s) => profileApi.portfolios.list(s),
    !!q.data?.role.includes("freelancer"),
  );
  // Retrieve skills only when profile skills are available
  const skills = useQuery(
    "skill-catalog",
    () => profileApi.skills(),
    !!q.data?.role.includes("freelancer") && q.data?.skills !== undefined,
  );

  const a = useAction();

  const roleSwitchAvailable = false;

  return (
    <>
      <Heading
        title="Your profile"
        description="Manage your details and professional experience."
      />

      <QueryView query={q}>
        {(p) => (
          <>
            {/* Shared profile editor */}
            <ProfileForm key={p.id} profile={p} />

            {/* Enable another role */}
            {role === "freelancer" && p.role.length === 1 && (
              <div className="project">
                <h3>Enable client workspace</h3>

                <p>
                  Adding a role after registration is currently unavailable. You
                  can select both roles when creating an account.
                </p>

                <Notice error={a.error} success={a.success} />

                <Button
                  variant="outline"
                  disabled={!roleSwitchAvailable || a.busy}
                  onClick={() =>
                    void a.run(async () => {
                      throw new Error(
                        "Role switching is not available on this backend yet.",
                      );
                    })
                  }
                >
                  Enable client
                </Button>
              </div>
            )}

            {/* Freelancer-specific sections */}
            {p.role.includes("freelancer") && (
              <>
                {/* Skills */}
                {p.skills !== undefined ? (
                  <QueryView query={skills}>
                    {(list) => (
                      <SkillEditor key={p.id} profile={p} skills={list} />
                    )}
                  </QueryView>
                ) : (
                  <Empty title="Profile skills are not available yet" />
                )}

                {/* Portfolio */}
                <QueryView query={portfolio}>
                  {(items) => (
                    <Portfolio
                      profile={{
                        ...p,
                        portfolio_items: items,
                      }}
                      editable
                      refresh={portfolio.refresh}
                    />
                  )}
                </QueryView>
              </>
            )}

            {/* Reviews */}
            {p.reviews !== undefined ? (
              <ReviewsList profile={p} />
            ) : (
              <Empty title="Reviews are not available yet" />
            )}
          </>
        )}
      </QueryView>
    </>
  );
}
export function Talent() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(
      params.get("search")?.slice(0, 100) ?? "",
    ),
    [filter, setFilter] = useState(search),
    [skillId, setSkillId] = useState(""),
    [page, setPage] = useState(1),
    skills = useQuery("skills", () => profileApi.skills()),
    q = useQuery(
      "talent-" + JSON.stringify([filter, skillId, page]),

      (s) =>
        profileApi.talent(
          {
            search: filter,
            skill_id: skillId ? Number(skillId) : undefined,
            page,
            limit: 12,
          },
          s,
        ),
    );
  return (
    <>
      <Heading
        title="Explore talent"
        description="Find freelancers by skills and professional experience."
      />
      <form
        className="project filters"
        onSubmit={(e) => {
          e.preventDefault();
          setFilter(search.trim());
          setParams(search.trim() ? { search: search.trim() } : {}, {
            replace: true,
          });
          setPage(1);
        }}
      >
        <label>
          Search
          <input value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label>
          Skill
          <select
            value={skillId}
            disabled={skills.loading || !!skills.error}
            onChange={(e) => {
              setSkillId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All skills</option>
            {(skills.data || []).map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {skills.loading && <small>Loading skills...</small>}
          {skills.error && (
            <>
              <Notice error={skills.error} />

              <Button type="button" variant="outline" onClick={skills.refresh}>
                Retry
              </Button>
            </>
          )}
        </label>
        <Button type="submit">Search</Button>
      </form>
      <QueryView query={q}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="grid">
                {data.items.map((p) => (
                  <article className="project talent" key={p.id}>
                    <div className="person">
                      <Avatar user={p} />
                      <div>
                        <h3>{fullName(p)}</h3>
                        <p>{p.professional_title || "Freelancer"}</p>
                      </div>
                    </div>
                    {p.is_verified && <Badge status="verified" />}
                    <p>{p.bio || "No bio provided."}</p>
                    <small>
                      {p.years_of_experience == null
                        ? "Experience not listed"
                        : p.years_of_experience + " years of experience"}
                    </small>
                    <Badge status={p.availability_status || "unavailable"} />
                    <TalentActions person={p} />
                  </article>
                ))}
              </div>
            ) : (
              <Empty title="No freelancers found" />
            )}
            <Pagination
              page={page}
              total={data.total}
              limit={data.limit}
              setPage={setPage}
            />
          </>
        )}
      </QueryView>
    </>
  );
}

export function PublicProfile() {
  const { id } = useParams();

  const freelancerId = Number(id);

  const validId = Number.isInteger(freelancerId) && freelancerId > 0;

  const q = useQuery(
    "public-profile-" + id,
    (s) => profileApi.get(freelancerId, s),
    validId,
  );

  if (!validId) {
    return <Empty title="Invalid freelancer ID" />;
  }

  return (
    <QueryView query={q}>
      {(p) => (
        <>
          <LinkButton to="/client/talent" outline>
            Back to talent discovery
          </LinkButton>

          <Heading
            title={fullName(p)}
            description={p.professional_title || "Freelancer"}
          />

          {/* Professional profile */}
          <article className="project profile-card">
            <Avatar user={p} />

            {p.is_verified && <Badge status="verified" />}

            <Badge status={p.availability_status || "unavailable"} />

            <p className="preserve">{p.bio || "No bio provided."}</p>

            <p>
              {p.years_of_experience == null
                ? "Experience not listed"
                : p.years_of_experience + " years of experience"}
            </p>

            {/* Freelancer skills */}
            <h3>Skills</h3>

            {p.skills === undefined ? (
              <p>Skills are not available yet.</p>
            ) : p.skills.length > 0 ? (
              <div className="tags">
                {p.skills.map((s) => (
                  <span key={s.skill_id}>
                    {s.skill?.name || s.skill_id}
                    {" · "}
                    {label(s.proficiency_level || "beginner")}
                  </span>
                ))}
              </div>
            ) : (
              <p>No skills added yet.</p>
            )}
          </article>

          {/* Freelancer portfolio */}
          {p.portfolio_items !== undefined ? (
            <Portfolio profile={p} />
          ) : (
            <Empty title="Portfolio is not available yet" />
          )}

          {/* Freelancer reviews */}
          {p.reviews !== undefined ? (
            <ReviewsList profile={p} />
          ) : (
            <Empty title="Reviews are not available yet" />
          )}
        </>
      )}
    </QueryView>
  );
}
