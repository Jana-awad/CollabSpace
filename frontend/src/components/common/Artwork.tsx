import { useRef, useState, type ReactNode } from "react";
import { ArrowRight, ExternalLink, ImageOff, X } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { profileApi } from "../../api/profiles";
import { fullName, safeUrl } from "../../utils/format";
import type { PortfolioItem, PublicUser } from "../../types";
import { useQuery } from "../../hooks/useQuery";
import { Button, LinkButton, QueryView } from "./UI";

type Work = Pick<PortfolioItem, "image_url" | "title"> &
  Partial<Pick<PortfolioItem, "description" | "project_url">>;

export function WorkLink({ item, to }: { item: Work; to?: string }) {
  const url = safeUrl(item.project_url);
  if (url)
    return (
      <a
        className="work-link"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={"Open project in a new tab: " + item.title}
      >
        Open project <ExternalLink size={16} />
      </a>
    );
  return to ? (
    <Link
      className="work-link"
      aria-label={"Project details: " + item.title}
      to={to}
    >
      Project details <ArrowRight size={16} />
    </Link>
  ) : null;
}

export function Artwork({ item, to }: { item: Work; to?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState<string>();
  const url = safeUrl(item.image_url);
  if (!url || failed === url)
    return (
      <div className="art-missing">
        <span>
          <ImageOff size={20} /> Preview unavailable
        </span>
      </div>
    );
  return (
    <>
      <button
        type="button"
        className="artwork"
        aria-haspopup="dialog"
        aria-label={"Preview " + item.title}
        onClick={() => dialog.current?.showModal()}
      >
        <img
          src={url}
          loading="lazy"
          alt={item.title}
          onError={() => setFailed(url)}
        />
      </button>
      <dialog
        ref={dialog}
        className="art-dialog"
        aria-label={item.title}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="spread">
          <h3>{item.title}</h3>
          <button
            type="button"
            className="theme-toggle"
            aria-label="Close preview"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <img src={url} loading="lazy" alt={item.title} />
        {item.description && <p className="preserve">{item.description}</p>}
        <div className="spread">
          <WorkLink item={item} to={to} />
          <a href={url} target="_blank" rel="noopener noreferrer">
            Original image <ExternalLink size={15} />
          </a>
        </div>
      </dialog>
    </>
  );
}

export function Samples({
  items,
  owner = false,
  controls,
}: {
  items: PortfolioItem[];
  owner?: boolean;
  controls?: (item: PortfolioItem) => ReactNode;
}) {
  const { role } = useParams();
  return (
    <div className="work-samples">
      {items.map((item) => {
        const base = owner
          ? "/" + role + "/profile"
          : "/client/talent/" + item.freelancer_id;
        const to = base + "/portfolio/" + item.id;
        return (
          <article key={item.id} className="project sample-card">
            <Artwork item={item} to={to} />
            <div className="sample-copy">
              <h3>{item.title}</h3>
              <p className="preserve">{item.description}</p>
              <WorkLink item={item} to={to} />
              {controls?.(item)}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function PortfolioPeek({ id }: { id: number }) {
  const [opened, setOpened] = useState(false);
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Button
        expanded={visible}
        variant="outline"
        onClick={() => {
          setOpened(true);
          setVisible(!visible);
        }}
      >
        {visible ? "Hide portfolio" : "Preview portfolio"}
      </Button>
      {opened && (
        <div hidden={!visible}>
          <ProfileSamples id={id} />
        </div>
      )}
    </>
  );
}

function ProfileSamples({ id }: { id: number }) {
  const q = useQuery("samples-" + id, (s) => profileApi.get(id, s));
  return (
    <QueryView query={q}>
      {(p) =>
        p.portfolio_items?.length ? (
          <Samples items={p.portfolio_items} />
        ) : (
          <p>No portfolio items yet.</p>
        )
      }
    </QueryView>
  );
}

export function TalentActions({ person }: { person: PublicUser }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const name = fullName(person);
  return (
    <div className="talent-actions" role="group" aria-label={name}>
      <button
        type="button"
        className="button outline"
        aria-haspopup="dialog"
        onClick={() => {
          setOpened(true);
          dialog.current?.showModal();
        }}
      >
        Preview portfolio
      </button>
      <LinkButton to={`/client/talent/${person.id}`}>View profile</LinkButton>
      <dialog
        ref={dialog}
        className="portfolio-preview"
        aria-label={name + " portfolio"}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <header className="spread">
          <h3>{name} &middot; Portfolio</h3>
          <button
            type="button"
            className="theme-toggle"
            aria-label="Close portfolio"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </header>
        {opened && <ProfileSamples id={person.id} />}
      </dialog>
    </div>
  );
}
