import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Orbit,
  Pause,
  Play,
  Menu,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion, useSpring } from "motion/react";
import { Logo, ThemeToggle, LinkButton } from "../../components/common/UI";
import { OrbitScene } from "../../components/common/OrbitScene";
import {
  Industries,
  TalentRail,
  Gallery,
  Opportunities,
} from "../../components/landing/Market";
import {
  Matching,
  Lifecycle,
  Roles,
  Trust,
} from "../../components/landing/Experience";
import { useAuth } from "../../context/AuthContext";
import { roleHome } from "../../utils/format";

const links = [
  ["industries", "Industries"],
  ["talent", "Talent"],
  ["gallery", "Portfolio"],
  ["matching", "AI matching"],
  ["process", "How it works"],
  ["faq", "FAQ"],
];

function Navigation({ workspace }: { workspace: string }) {
  const { user } = useAuth();
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState("");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-90px 0px -35% 0px" },
    );
    document
      .querySelectorAll(".landing main>section")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return (
    <header
      className="mast"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          setMenu(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && menu) {
          setMenu(false);
          e.currentTarget
            .querySelector<HTMLButtonElement>(".menu-btn")
            ?.focus();
        }
      }}
    >
      <div className="landingnav">
        <Logo />
        <div className="nav-actions">
          <ThemeToggle />
          {user ? (
            <LinkButton to={workspace}>Workspace</LinkButton>
          ) : (
            <>
              <Link to="/login">Sign in</Link>
              <LinkButton to="/register">
                Get started <ArrowUpRight size={16} />
              </LinkButton>
            </>
          )}
          <button
            className="theme-toggle menu-btn"
            aria-expanded={menu}
            aria-controls="site-links"
            aria-label="Section menu"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
        <nav
          id="site-links"
          aria-label="Explore"
          className={menu ? "expanded" : ""}
        >
          {links.map(([id, label]) => (
            <a
              key={id}
              href={"#" + id}
              aria-current={active === id ? "location" : undefined}
              onClick={() => setMenu(false)}
            >
              {label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const reduce = useReducedMotion();
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const section = window.location.hash.slice(1);
    if (section)
      document.getElementById(section)?.scrollIntoView({ behavior: "instant" });
  }, []);
  const x = useSpring(0, { stiffness: 80, damping: 18 });
  const y = useSpring(0, { stiffness: 80, damping: 18 });
  const workspace = user?.role[0] ? roleHome(user.role[0]) : "/login";
  const hire = user ? "/client/talent" : "/register?role=client";
  const work = user ? "/freelancer/discover" : "/register?role=freelancer";
  const ctas = (
    <div className="actions">
      {(!user || user.role.includes("client")) && (
        <LinkButton to={hire}>
          Hire talent <ArrowRight size={19} />
        </LinkButton>
      )}
      {(!user || user.role.includes("freelancer")) && (
        <LinkButton to={work} outline>
          <BriefcaseBusiness size={18} /> Find work
        </LinkButton>
      )}
      {user && !user.role.some((r) => r !== "admin") && (
        <LinkButton to={workspace}>Open administration</LinkButton>
      )}
    </div>
  );
  return (
    <div className={"landing" + (paused ? " paused" : "")}>
      <Navigation workspace={workspace} />
      <main>
        <section
          id="home"
          className="hero"
          onPointerMove={(e) => {
            if (reduce || paused || e.pointerType !== "mouse") return;
            const box = e.currentTarget.getBoundingClientRect();
            x.set(((e.clientX - box.left) / box.width - 0.5) * 34);
            y.set(((e.clientY - box.top) / box.height - 0.5) * 26);
          }}
          onPointerLeave={() => {
            x.set(0);
            y.set(0);
          }}
        >
          <div className="heroCopy">
            <span className="eyebrow">
              <Orbit size={19} /> Work in Orbit
            </span>
            <h1>
              <span>
                Where <i aria-hidden="true">✦</i>
              </span>
              <span>talent meets</span>
              <em>opportunity.</em>
            </h1>
            <p>
              Where ideas become reality. Discover independent talent, find your
              next project and choose who to work with.
            </p>
            {ctas}
          </div>
          <div className="illustration">
            <motion.div style={reduce || paused ? undefined : { x, y }}>
              <OrbitScene />
            </motion.div>
            {!reduce && (
              <button
                type="button"
                className="theme-toggle playback"
                aria-label={
                  paused ? "Play orbital animation" : "Pause orbital animation"
                }
                onClick={() => {
                  x.set(0);
                  y.set(0);
                  setPaused(!paused);
                }}
              >
                {paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
            )}
          </div>
        </section>
        <Industries />
        <TalentRail />
        <Gallery />
        <Opportunities />
        <Matching />
        <Lifecycle />
        <Roles />
        <Trust />
        <section className="last-call">
          <div>
            <span className="eyebrow">Work in Orbit</span>
            <h2>Who will you work with next?</h2>
            {ctas}
          </div>
          <OrbitScene compact />
        </section>
      </main>
      <footer className="footer">
        <div>
          <Logo />
          <p>Freelance collaboration</p>
        </div>
        <div>
          <strong>Discover</strong>
          <a href="#industries">Industries</a>
          <a href="#gallery">Portfolio</a>
          <a href="#opportunities">Projects</a>
        </div>
        <div>
          <strong>Platform</strong>
          <a href="#matching">AI matching</a>
          <a href="#process">How it works</a>
          <a href="#trust">Account protection</a>
          <a href="/privacy">Privacy Policy</a>
        </div>
        <div>
          <strong>Account</strong>
          <Link to={workspace}>{user ? "Workspace" : "Sign in"}</Link>
          <a href="#workspaces">Compare roles</a>
          <a href="#faq">FAQ</a>
        </div>
      </footer>
    </div>
  );
}
