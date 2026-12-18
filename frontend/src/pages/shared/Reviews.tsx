import { useParams } from "react-router-dom";
import { reviewsApi } from "../../api/collaboration";
import { useQuery } from "../../hooks/useQuery";
import { useAuth } from "../../context/AuthContext";
import {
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
  return (
    <>
      <Heading
        title="Reviews & ratings"
        description="Feedback from completed collaborations."
        action={
          <LinkButton to={`/${role}/projects`} outline>
            Completed projects
          </LinkButton>
        }
      />
      <QueryView query={q}>
        {(rows) =>
          rows.length ? (
            <div className="stack">
              {rows.map((r) => (
                <article className="project" key={r.id}>
                  <div className="spread">
                    <h3>{r.project?.title || `Project #${r.project_id}`}</h3>
                    <Stars rating={r.rating} />
                  </div>
                  <p>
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
