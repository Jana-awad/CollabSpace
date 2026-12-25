import { useDeadlines } from "../../hooks/useDeadlines";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { projectsApi, matchesApi } from "../../api/projects";
import { profileApi } from "../../api/profiles";
import { useQuery } from "../../hooks/useQuery";
import {
  Heading,
  QueryView,
  Empty,
  Button,
  Pagination,
  LinkButton,
  Notice,
} from "../../components/common/UI";
import { ProjectCard } from "../../components/common/ProjectCard";
import { applicationsOpen } from "../../utils/format";
import { useAuth } from "../../context/AuthContext";
export function Discovery() {
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState({
      search: "",
      category: params.get("category")?.slice(0, 100) ?? "",
      skill_id: "",
      min_budget: "",
      max_budget: "",
    }),
    [filters, setFilters] = useState(draft),
    [page, setPage] = useState(1),
    [error, setError] = useState("");
  const q = useQuery(
    "discover-" + JSON.stringify([filters, page]),
    (s) =>
      projectsApi.list(
        {
          search: filters.search || undefined,
          category: filters.category || undefined,
          skill_id: filters.skill_id ? Number(filters.skill_id) : undefined,
          min_budget: filters.min_budget
            ? Number(filters.min_budget)
            : undefined,
          max_budget: filters.max_budget
            ? Number(filters.max_budget)
            : undefined,
          page,
          limit: 12,
        },
        s,
      ),
    true, // Enables the API request.
    30000, // Automatically refreshes the project list every 30 seconds.
  );
  useDeadlines(q.data?.items);
  const skills = useQuery("skills", () => profileApi.skills());
  function search(e: FormEvent) {
    e.preventDefault();

    if (
      draft.min_budget &&
      draft.max_budget &&
      Number(draft.min_budget) > Number(draft.max_budget)
    ) {
      setError("Minimum budget must not exceed maximum.");
      return;
    }

    if (
      [draft.min_budget, draft.max_budget].some(
        (value) =>
          value !== "" &&
          (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) > 9999999999.99),
      )
    ) {
      setError(
        "Enter a valid non-negative budget with at most two decimal places.",
      );
      return;
    }

    setError("");
    setPage(1);

    setFilters({
      ...draft,
      search: draft.search.trim(),
      category: draft.category.trim(),
    });
  }
  return (
    <>
      <Heading
        title="Discover projects"
        description="Explore projects that are still accepting applications."
      />
      <form className="project search-panel" onSubmit={search}>
        <div className="form-grid">
          <label>
            Search projects
            <input
              value={draft.search}
              onChange={(e) => setDraft({ ...draft, search: e.target.value })}
              maxLength={200}
              placeholder="React, design, writing..."
            />
          </label>
          <label>
            Category
            <input
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              maxLength={100}
              placeholder="Any category"
            />
          </label>
          <label>
            Required skill
            <select
              value={draft.skill_id}
              onChange={(e) => setDraft({ ...draft, skill_id: e.target.value })}
            >
              <option value="">Any skill</option>
              {(skills.data || []).map((s) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Minimum budget
            <input
              type="number"
              min={0}
              max={9999999999.99}
              step="0.01"
              value={draft.min_budget}
              onChange={(e) =>
                setDraft({ ...draft, min_budget: e.target.value })
              }
            />
          </label>
          <label>
            Maximum budget
            <input
              type="number"
              min={0}
              max={9999999999.99}
              step="0.01"
              value={draft.max_budget}
              onChange={(e) =>
                setDraft({ ...draft, max_budget: e.target.value })
              }
            />
          </label>
        </div>
        <Notice error={error || skills.error} />
        {/* Display a loading message or allow retrying if the request fails. */}
        {skills.error && (
          <Button variant="outline" onClick={skills.refresh}>
            Retry skills
          </Button>
        )}
        {skills.loading && <p role="status">Loading skills...</p>}
        <div className="actions">
          <Button type="submit" disabled={q.loading}>
            <Search size={16} /> Search
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const clear = {
                search: "",
                category: "",
                skill_id: "",
                min_budget: "",
                max_budget: "",
              };
              setParams({}, { replace: true });
              setDraft(clear);
              setFilters(clear);
              setPage(1);
              setError("");
            }}
          >
            Reset
          </Button>
        </div>
      </form>
      <QueryView query={q}>
        {(data) => (
          <>
            <p role="status">{data.total} matching projects</p>

            {data.items.length ? (
              <div className="grid">
                {data.items.map((p) => (
                  <ProjectCard key={p.id} project={p} role="freelancer" />
                ))}
              </div>
            ) : (
              <Empty
                title="No matching projects"
                description="Try changing your search filters."
              />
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
export function Matches() {
  const { user } = useAuth();
  const q = useQuery("project-matches", (s) => matchesApi.projects(s));
  useDeadlines(q.data?.map((m) => m.project));
  return (
    <>
      <Heading
        title="AI project matches"
        description="Compare the reasoning and project requirements before you apply. A match does not guarantee work."
        action={
          <LinkButton to="/freelancer/discover" outline>
            All projects
          </LinkButton>
        }
      />
      {q.error ? (
        <div className="project">
          <Notice error="Recommendations unavailable. You can still search and apply manually." />
          <div className="actions">
            <Button variant="outline" onClick={q.refresh}>
              Retry
            </Button>
            <LinkButton to="/freelancer/discover">Browse projects</LinkButton>
          </div>
        </div>
      ) : (
        <QueryView query={q}>
          {(matches) => {
            const valid = matches
              .filter(
                (m) =>
                  m.match_type === "project_match" &&
                  m.project &&
                  m.project.client_id !== user?.id &&
                  applicationsOpen(m.project),
              )
              .sort((a, b) => Number(b.match_score) - Number(a.match_score));
            return valid.length ? (
              <div className="grid">
                {valid.map((m) => (
                  <ProjectCard
                    key={m.id}
                    project={m.project!}
                    match={m}
                    role="freelancer"
                  />
                ))}
              </div>
            ) : (
              <Empty
                title="No matching open projects"
                description="Complete your profile and check again later."
                action={
                  <LinkButton to="/freelancer/profile" outline>
                    Update profile
                  </LinkButton>
                }
              />
            );
          }}
        </QueryView>
      )}
    </>
  );
}
