import { useDeadlines } from "../../hooks/useDeadlines";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, LoaderCircle } from "lucide-react";

import { projectsApi, matchesApi } from "../../api/projects";
import { profileApi } from "../../api/profiles";
import { useQuery } from "../../hooks/useQuery";
import { errorMessage } from "../../api/http";

import {
  Heading,
  QueryView,
  Empty,
  Button,
  Pagination,
  LinkButton,
  Notice,
  Loading,
} from "../../components/common/UI";

import { ProjectCard } from "../../components/common/ProjectCard";
import { applicationsOpen } from "../../utils/format";
import { useAuth } from "../../context/AuthContext";

// ==========================================
// PROJECT DISCOVERY
// ==========================================

export function Discovery() {
  const [params, setParams] = useSearchParams();

  const [draft, setDraft] = useState({
    search: "",
    category: params.get("category")?.slice(0, 100) ?? "",
    skill_id: "",
    min_budget: "",
    max_budget: "",
  });

  const [filters, setFilters] = useState(draft);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  // Retrieve available projects.
  const q = useQuery(
    "discover-" + JSON.stringify([filters, page]),
    (s) =>
      projectsApi.list(
        {
          search: filters.search || undefined,
          category: filters.category || undefined,
          skill_id: filters.skill_id
            ? Number(filters.skill_id)
            : undefined,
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
    true,
    30000,
  );

  // Keep application deadlines updated.
  useDeadlines(q.data?.items);

  // Retrieve available skills.
  const skills = useQuery("skills", () => profileApi.skills());

  // Validate and apply search filters.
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
          (!/^\d+(\.\d{1,2})?$/.test(value) ||
            Number(value) > 9999999999.99),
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
              onChange={(e) =>
                setDraft({ ...draft, search: e.target.value })
              }
              maxLength={200}
              placeholder="React, design, writing..."
            />
          </label>

          <label>
            Category
            <input
              value={draft.category}
              onChange={(e) =>
                setDraft({ ...draft, category: e.target.value })
              }
              maxLength={100}
              placeholder="Any category"
            />
          </label>

          <label>
            Required skill
            <select
              value={draft.skill_id}
              onChange={(e) =>
                setDraft({ ...draft, skill_id: e.target.value })
              }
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
                setDraft({
                  ...draft,
                  min_budget: e.target.value,
                })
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
                setDraft({
                  ...draft,
                  max_budget: e.target.value,
                })
              }
            />
          </label>
        </div>

        <Notice error={error || skills.error} />

        {skills.error && (
          <Button variant="outline" onClick={skills.refresh}>
            Retry skills
          </Button>
        )}

        {skills.loading && (
          <p role="status">Loading skills...</p>
        )}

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
            <p role="status">
              {data.total} matching projects
            </p>

            {data.items.length ? (
              <div className="grid">
                {data.items.map((p) => (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    role="freelancer"
                  />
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

// ==========================================
// CS-65: AI PROJECT RECOMMENDATIONS
// ==========================================

export function Matches() {
  const { user } = useAuth();

  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const [generationSuccess, setGenerationSuccess] = useState("");

  // Retrieve saved recommendations for the logged-in freelancer.
  const q = useQuery(
    "project-matches-" + user?.id,
    (signal) => matchesApi.projects(signal),
    Boolean(user?.id),
    30000,
  );

  // Keep application deadlines updated.
  useDeadlines(q.data?.map((match) => match.project));

  // Keep only valid recommendations belonging to this freelancer.
  const validMatches = (q.data || [])
    .filter(
      (match) =>
        match.user_id === user?.id &&
        match.match_type === "project_match" &&
        match.project &&
        match.project.client_id !== user?.id &&
        Number(match.match_score) > 0 &&
        applicationsOpen(match.project),
    )
    .sort(
      (a, b) => Number(b.match_score) - Number(a.match_score),
    );

  // Generate or regenerate AI recommendations.
  async function generateRecommendations() {
    if (!user || generating || q.loading) {
      return;
    }

    setGenerating(true);
    setGenerationError("");
    setGenerationSuccess("");

    try {
      // Request new recommendations from the backend.
      const matches = await matchesApi.generateProjects();

      // Reload the saved recommendations.
      q.refresh();

      if (matches.length === 0) {
        setGenerationSuccess(
          "No eligible projects were found.",
        );
      } else {
        setGenerationSuccess(
          "Project recommendations updated successfully.",
        );
      }
    } catch (error) {
      // Preserve existing recommendations if generation fails.
      setGenerationError(
        errorMessage(error) +
          " You can still browse projects manually.",
      );
    } finally {
      // Allow the user to retry.
      setGenerating(false);
    }
  }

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

      {/* Recommendation controls */}
      <div className="project">
        <div className="actions">
          <Button
            disabled={!user || generating || q.loading}
            onClick={() => void generateRecommendations()}
          >
            {generating && (
              <LoaderCircle
                size={16}
                className="spinning"
              />
            )}

            {generating
              ? "Generating recommendations..."
              : validMatches.length > 0
                ? "Regenerate recommendations"
                : "Generate recommendations"}
          </Button>

          <LinkButton to="/freelancer/profile" outline>
            Update profile
          </LinkButton>
        </div>

        {generating && (
          <p role="status">
            AI is evaluating projects based on your profile
            and skills. Please wait.
          </p>
        )}

        <Notice
          error={generationError}
          success={generationSuccess}
        />
      </div>

      {/* Error state */}
      {q.error && (
        <div className="project">
          <Notice
            error="Could not load recommendations. You can still browse projects manually."
          />

          <div className="actions">
            <Button
              variant="outline"
              disabled={generating || q.loading}
              onClick={q.refresh}
            >
              Retry loading
            </Button>

            <LinkButton to="/freelancer/discover">
              Browse projects
            </LinkButton>
          </div>
        </div>
      )}

      {/* Loading, results and empty states */}
      {q.loading ||
      (generating && validMatches.length === 0) ? (
        <Loading />
      ) : validMatches.length > 0 ? (
        <>
          <p role="status">
            {validMatches.length} evaluated projects
          </p>

          <div className="grid">
            {validMatches.map((match) => (
              <ProjectCard
                key={match.id}
                project={match.project!}
                match={match}
                role="freelancer"
              />
            ))}
          </div>
        </>
      ) : q.data !== null && !q.error ? (
        <Empty
          title="No project recommendations yet"
          description="Generate recommendations based on your profile and skills, or browse all available projects."
          action={
            <LinkButton
              to="/freelancer/discover"
              outline
            >
              Browse projects
            </LinkButton>
          }
        />
      ) : null}
    </>
  );
}