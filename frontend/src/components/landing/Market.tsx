import { useDeadlines } from "../../hooks/useDeadlines";
import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Camera,
  Code2,
  PenTool,
  Megaphone,
  Languages,
  Landmark,
  LineChart,
  Video,
  GraduationCap,
  CalendarDays,
  PenLine,
  LockKeyhole,
  BriefcaseBusiness,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { profileApi } from "../../api/profiles";
import { projectsApi } from "../../api/projects";
import { demo, works } from "./showcase";
import { useQuery } from "../../hooks/useQuery";
import { useAuth } from "../../context/AuthContext";
import { applicationsOpen, fullName } from "../../utils/format";
import { Avatar, Empty, LinkButton, QueryView, Tags } from "../common/UI";
import { ProjectCard } from "../common/ProjectCard";
import { Artwork, WorkLink } from "../common/Artwork";

const fields = [
  [
    "Development",
    Code2,
    "Web Development",
    "developer",
    "01",
    "Storefronts and web apps",
  ],
  [
    "Design",
    PenTool,
    "Graphic Design",
    "designer",
    "03",
    "Brand identity and packaging",
  ],
  [
    "Photography",
    Camera,
    "Photography",
    "photographer",
    "10",
    "Food and product shoots",
  ],
  [
    "Marketing",
    Megaphone,
    "Digital Marketing",
    "marketing",
    "08",
    "Campaigns and social strategy",
  ],
  [
    "Writing",
    PenLine,
    "Writing & Translation",
    "copywriter",
    "06",
    "Editorial and web copy",
  ],
  [
    "Translation",
    Languages,
    "Translation",
    "translator",
    "18",
    "Localization and bilingual guides",
  ],
  [
    "Architecture",
    Landmark,
    "Architecture & Interior Design",
    "architect",
    "14",
    "Spaces and visualization",
  ],
  [
    "Finance",
    LineChart,
    "Finance & Accounting",
    "bookkeeper",
    "16",
    "Bookkeeping and forecasting",
  ],
  [
    "Video production",
    Video,
    "Video & Animation",
    "video",
    "12",
    "Film and motion design",
  ],
  [
    "Education",
    GraduationCap,
    "Education & Tutoring",
    "tutor",
    "21",
    "Tutoring and course materials",
  ],
  [
    "Virtual assistance",
    CalendarDays,
    "Administrative Support",
    "assistant",
    "20",
    "Scheduling and operations",
  ],
] as const;

export function Section({
  id,
  kicker,
  title,
  children,
}: {
  id: string;
  kicker: string;
  title: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <section id={id} className="market-section" aria-labelledby={id + "-title"}>
      <motion.header
        initial={reduce ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
      >
        <span className="eyebrow">{kicker}</span>
        <h2 id={id + "-title"}>
          {title}
          <span>.</span>
        </h2>
      </motion.header>
      {children}
    </section>
  );
}

export function Industries() {
  const { user } = useAuth();
  const [index, setIndex] = useState(1);
  const [name, Icon, category, term, image, caption] = fields[index];
  return (
    <Section
      id="industries"
      kicker="Explore industries"
      title="Choose your field"
    >
      <div className="industry-layout">
        <div className="industry-index">
          {fields.map(([label, Symbol], i) => (
            <button
              key={label}
              type="button"
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            >
              <Symbol size={20} />
              {label}
            </button>
          ))}
        </div>
        <div className="industry-feature" aria-live="polite">
          <img
            key={image}
            src={demo("portfolios/" + image + ".jpg")}
            alt=""
            loading="lazy"
            onError={(e) => (e.currentTarget.hidden = true)}
          />
          <div>
            <Icon />
            <h3>{name}</h3>
            <p>{caption}</p>
            <div className="actions">
              {(!user || user.role.includes("client")) && (
                <Link to={"/client/talent?search=" + encodeURIComponent(term)}>
                  Find talent <ArrowUpRight size={16} />
                </Link>
              )}
              {(!user || user.role.includes("freelancer")) && (
                <Link
                  to={
                    "/freelancer/discover?category=" +
                    encodeURIComponent(category)
                  }
                >
                  Find projects <ArrowUpRight size={16} />
                </Link>
              )}
              {!user && <small>Sign in to browse</small>}
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}

function Rail({ children }: { children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  function scroll(dir: number) {
    const el = rail.current;
    if (!el) return;
    const step =
      (el.firstElementChild?.getBoundingClientRect().width ?? 0) + 20;
    const end = el.scrollWidth - el.clientWidth;
    const left =
      dir > 0 && el.scrollLeft >= end - 2
        ? 0
        : dir < 0 && el.scrollLeft < 2
          ? end
          : el.scrollLeft + dir * step;
    el.scrollTo({ left, behavior: reduce ? "instant" : "smooth" });
  }
  return (
    <div className="rail-wrap">
      <div className="rail-actions">
        {[-1, 1].map((dir) => (
          <button
            type="button"
            key={dir}
            className="theme-toggle"
            aria-label={
              dir < 0
                ? "Previous specialty or profile"
                : "Next specialty or profile"
            }
            onClick={() => scroll(dir)}
          >
            {dir < 0 ? <ArrowLeft /> : <ArrowRight />}
          </button>
        ))}
      </div>
      <div
        className="rail"
        tabIndex={0}
        role="region"
        aria-label="Talent carousel"
        ref={rail}
      >
        {children}
      </div>
    </div>
  );
}

function ProfileSkills({ id }: { id: number }) {
  const q = useQuery("landing-skills-" + id, (s) => profileApi.get(id, s));
  const skills =
    q.data?.skills?.flatMap((row) => (row.skill ? [row.skill] : [])) ?? [];
  return skills.length ? <Tags skills={skills} /> : null;
}

// Decorative portraits from the public demo collection, in industry order.
const portraits = [
  "lina",
  "sara",
  "tarek",
  "omar",
  "rima",
  "zainab",
  "rami",
  "bilal",
  "hana",
  "bassel",
  "farah",
];
export function TalentRail() {
  const { user } = useAuth();
  const client = !!user?.role.includes("client");
  const q = useQuery(
    "landing-talent-" + user?.id,
    (s) => profileApi.talent({ page: 1, limit: 6 }, s),
    client,
  );
  return (
    <Section
      id="talent"
      kicker="Talent directory"
      title={
        client
          ? "Meet the people behind the work"
          : "Find your next collaborator"
      }
    >
      {client ? (
        <QueryView query={q}>
          {(data) =>
            data.items.length ? (
              <Rail>
                {data.items.map((p) => (
                  <article className="project talent" key={p.id}>
                    <Avatar user={p} />
                    <h3>{fullName(p)}</h3>
                    <strong>{p.professional_title}</strong>
                    <p>{p.bio}</p>
                    <ProfileSkills id={p.id} />
                    <Link to={"/client/talent/" + p.id}>
                      View profile <ArrowUpRight size={17} />
                    </Link>
                  </article>
                ))}
              </Rail>
            ) : (
              <Empty title="No profiles available" />
            )
          }
        </QueryView>
      ) : (
        <>
          <p className="gate-copy">
            <LockKeyhole size={17} /> Client sign-in unlocks names, bios, skills
            and full profiles.
          </p>
          <Rail>
            {fields.map(([label, Icon, , term, , caption], i) => (
              <article className="specialty" key={label}>
                <img
                  src={demo("profiles/" + portraits[i] + ".jpg")}
                  loading="lazy"
                  alt=""
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
                <div>
                  <Icon />
                  <h3>{label}</h3>
                  <p>{caption}</p>
                  {!user ? (
                    <Link to={"/client/talent?search=" + term}>
                      Sign in to see talent <ArrowUpRight size={16} />
                    </Link>
                  ) : user.role.includes("freelancer") ? (
                    <Link to="/freelancer/profile">
                      Edit your specialty <ArrowUpRight size={16} />
                    </Link>
                  ) : null}
                </div>
              </article>
            ))}
          </Rail>
        </>
      )}
    </Section>
  );
}

export function Gallery() {
  const [group, setGroup] = useState("All work");
  const reduce = useReducedMotion();
  return (
    <Section
      id="gallery"
      kicker="Portfolio selection"
      title="Selected portfolio work"
    >
      <div className="switches" role="group" aria-label="Portfolio category">
        {["All work", ...new Set(works.map((w) => w.category))].map((g) => (
          <button
            key={g}
            aria-pressed={g === group}
            onClick={() => setGroup(g)}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="editorial">
        {works
          .filter((w) => group === "All work" || w.category === group)
          .map((work, i) => (
            <motion.figure
              key={group + work.file}
              initial={reduce ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: (i % 3) * 0.08 }}
            >
              <Artwork item={work} to={work.path} />
              <figcaption>
                <small>{work.category}</small>
                <strong>{work.title}</strong>
                <WorkLink item={work} to={work.path} />
              </figcaption>
            </motion.figure>
          ))}
      </div>
    </Section>
  );
}

export function Opportunities() {
  const { user } = useAuth();
  const freelancer = !!user?.role.includes("freelancer");
  const q = useQuery(
    "landing-opportunities-" + user?.id,
    (s) => projectsApi.list({ page: 1, limit: 3 }, s),
    freelancer,
    30000,
  );
  useDeadlines(q.data?.items);
  return (
    <Section
      id="opportunities"
      kicker="Project opportunities"
      title="Find work that fits"
    >
      {freelancer ? (
        <>
          <QueryView query={q}>
            {(data) =>
              data.items.some(applicationsOpen) ? (
                <div className="grid">
                  {data.items.filter(applicationsOpen).map((p) => (
                    <ProjectCard project={p} role="freelancer" key={p.id} />
                  ))}
                </div>
              ) : (
                <Empty title="No open projects right now" />
              )
            }
          </QueryView>
          <div className="actions">
            <LinkButton to="/freelancer/discover">
              Explore all projects <ArrowRight size={18} />
            </LinkButton>
          </div>
        </>
      ) : (
        <div className="opportunity-gate">
          <BriefcaseBusiness size={34} />
          <div>
            <h3>Open projects are visible to freelancers</h3>
            <p>
              Compare budgets, required skills and application deadlines before
              you write a proposal.
            </p>
          </div>
          {!user ? (
            <Link
              className="button"
              to="/login"
              state={{ destination: "/freelancer/discover", search: "" }}
            >
              Sign in to browse <ArrowRight size={18} />
            </Link>
          ) : user.role.includes("client") ? (
            <LinkButton to="/client/projects/new">Post a project</LinkButton>
          ) : null}
        </div>
      )}
    </Section>
  );
}
