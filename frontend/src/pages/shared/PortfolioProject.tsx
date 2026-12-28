import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { profileApi } from "../../api/profiles";
import { useAuth } from "../../context/AuthContext";
import { useQuery } from "../../hooks/useQuery";
import { Artwork, WorkLink } from "../../components/common/Artwork";
import {
  Empty,
  Logo,
  QueryView,
  ThemeToggle,
} from "../../components/common/UI";
import { works } from "../../components/landing/showcase";
import { fullName } from "../../utils/format";
import type { PortfolioItem } from "../../types";

type Entry = Pick<PortfolioItem, "image_url" | "title" | "description"> & {
  project_url?: string | null;
  path: string;
};

function Detail({
  entries,
  path,
  context,
  back,
}: {
  entries: Entry[];
  path: string;
  context: string;
  back: string;
}) {
  const work = entries.find((entry) => entry.path === path);
  const others = entries.filter((entry) => entry.path !== path);
  return (
    <div className="work-detail">
      <Link to={back}>
        <ArrowLeft size={18} /> Back to{" "}
        {back === "/#gallery" ? "gallery" : "profile"}
      </Link>
      {work ? (
        <>
          <article className="project work-feature">
            <Artwork item={work} />
            <div className="stack">
              <span className="eyebrow">{context}</span>
              <h1>{work.title}</h1>
              <p className="preserve">{work.description}</p>
              <WorkLink item={work} />
            </div>
          </article>
          {!!others.length && (
            <>
              <h2>
                {back === "/#gallery"
                  ? "More from the gallery"
                  : "More from this portfolio"}
              </h2>
              <div className="grid">
                {others.map((entry) => (
                  <Link
                    className="project work-next"
                    key={entry.path}
                    to={entry.path}
                  >
                    {entry.title}
                    <ArrowRight size={18} />
                  </Link>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <Empty
          title="Portfolio project unavailable"
          description="This item could not be found."
        />
      )}
    </div>
  );
}

function AccountProject() {
  const { role, id, item } = useParams();
  const { user } = useAuth();
  const owner = id === undefined;
  const allowed = owner
    ? !!user?.role.includes("freelancer")
    : Number.isSafeInteger(Number(id)) && Number(id) > 0;
  const back = owner ? "/" + role + "/profile" : "/client/talent/" + id;
  const q = useQuery(
    "portfolio-project-" + back,
    async (signal) => {
      if (owner)
        return {
          items: await profileApi.portfolios.list(signal),
          name: fullName(user),
        };
      const profile = await profileApi.get(Number(id), signal);
      return { items: profile.portfolio_items ?? [], name: fullName(profile) };
    },
    allowed,
  );
  if (!allowed) return <Empty title="Portfolio unavailable" />;
  return (
    <QueryView query={q}>
      {({ items, name }) => (
        <Detail
          context={name}
          back={back}
          entries={items.map((entry) => ({
            ...entry,
            path: back + "/portfolio/" + entry.id,
          }))}
          path={back + "/portfolio/" + item}
        />
      )}
    </QueryView>
  );
}

export default function PortfolioProject({
  showcase = false,
}: {
  showcase?: boolean;
}) {
  const { file } = useParams();
  if (!showcase) return <AccountProject />;
  const work = works.find((entry) => entry.file === file);
  return (
    <main className="showcase-page">
      <header className="spread">
        <Logo />
        <ThemeToggle />
      </header>
      <Detail
        entries={works}
        path={"/showcase/" + file}
        context={work?.category ?? "Portfolio"}
        back="/#gallery"
      />
    </main>
  );
}
