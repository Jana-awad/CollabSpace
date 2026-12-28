import { useState } from "react";
import { StatusFilter } from "../../components/common/StatusFilter";
import { useParams } from "react-router-dom";
import { reviewsApi } from "../../api/collaboration";
import { useQuery } from "../../hooks/useQuery";
import { useAuth } from "../../context/AuthContext";
import {
  Avatar,
  Heading,
  QueryView,
  Empty,
  Stars,
  LinkButton,
} from "../../components/common/UI";
import { dateTime, fullName } from "../../utils/format";
export default function Reviews() {
  const { role } = useParams(),
    { user } = useAuth(),
    q = useQuery("my-reviews", (s) => reviewsApi.mine(s));
  const [filter, setFilter] = useState("all");
  const direction = (id: number) => (id === user?.id ? "given" : "received");
  return (
    <>
      <Heading
        title="Reviews & ratings"
        description="Feedback from completed collaborations."
        action={
          <LinkButton to={`/${role}/projects?status=completed`} outline>
            Completed projects
          </LinkButton>
        }
      />
      <StatusFilter
        name="Review direction"
        options={["received", "given"]}
        selected={filter}
        values={q.data?.map((r) => direction(r.reviewer_id))}
        onChange={setFilter}
      />
      <QueryView query={q}>
        {(rows) =>
          rows.length ? (
            <div className="stack">
              {filter !== "all" &&
                !rows.some((r) => direction(r.reviewer_id) === filter) && (
                  <Empty title={"No reviews " + filter} />
                )}
              {rows
                .filter(
                  (r) =>
                    filter === "all" || direction(r.reviewer_id) === filter,
                )
                .map((r) => (
                  <article className="project" key={r.id}>
                    <div className="spread">
                      <h3>{r.project?.title || `Project #${r.project_id}`}</h3>
                      <Stars rating={r.rating} />
                    </div>
                    <p className="person">
                      <Avatar
                        user={
                          r.reviewer_id === user?.id ? r.reviewee : r.reviewer
                        }
                      />
                      {r.reviewer_id === user?.id
                        ? "Given to " + fullName(r.reviewee)
                        : "Received from " + fullName(r.reviewer)}
                    </p>
                    <p>{r.comment || "No comment."}</p>
                    <small>{dateTime(r.created_at)}</small>
                  </article>
                ))}
            </div>
          ) : (
            <Empty
              title="No reviews yet"
              description="Reviews can be submitted in the workspace after project completion."
            />
          )
        }
      </QueryView>
    </>
  );
}
