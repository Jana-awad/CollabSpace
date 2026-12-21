import {
  Orbit,
  Sparkles,
  Search,
  MessageCircle,
  CheckCircle2,
} from "lucide-react";
import { Logo, ThemeToggle, LinkButton } from "../../components/common/UI";
import { useAuth } from "../../context/AuthContext";
import { roleHome } from "../../utils/format";

export default function Landing() {
  const { user } = useAuth();
  const primaryRole = Array.isArray(user?.role) ? user.role[0] : user?.role;
  const workspacePath = primaryRole ? roleHome(primaryRole) : "/login";

  return (
    <>
      <header className="landingnav">
        <Logo />
        <div className="actions nav-actions">
          <ThemeToggle />
          {user ? (
            <LinkButton to={workspacePath}>My workspace</LinkButton>
          ) : (
            <>
              <LinkButton to="/login" outline>
                Sign in
              </LinkButton>
              <LinkButton to="/register">Get started</LinkButton>
            </>
          )}
        </div>
      </header>
      <section className="hero">
        <div className="orbit" />
        <div className="orbit o2" />
        <div className="orbit o3" />
        <div className="planet" />
        <div className="heroCopy">
          <span className="eyebrow">
            <Orbit size={17} /> Work in Orbit
          </span>
          <h1>
            Where talent meets <em>opportunity.</em>
          </h1>
          <p>
            Where ideas become reality. Discover projects, find the right
            collaborators, and move from the first proposal to the final
            delivery.
          </p>
          <div className="actions">
            <LinkButton
              to={user ? workspacePath : "/register?role=freelancer"}
            >
              Find work
            </LinkButton>
            <LinkButton
              to={user ? workspacePath : "/register?role=client"}
              outline
            >
              Hire talent
            </LinkButton>
          </div>
        </div>
        <div className="float f1">
          <Sparkles size={21} /> Smart matching
        </div>
        <div className="float f2">
          <CheckCircle2 size={21} /> Collaborate with confidence
        </div>
      </section>
      <section className="intro">
        <h2>From discovery to delivery.</h2>
        <div className="grid">
          {[
            [Search, "Discover", "Explore opportunities or publish a project."],
            [
              Sparkles,
              "Align",
              "Find relevant collaborators with AI suggestions.",
            ],
            [
              MessageCircle,
              "Create",
              "Communicate, deliver and review work together.",
            ],
          ].map(([Icon, title, desc]) => {
            const I = Icon as typeof Search;
            return (
              <article className="project" key={String(title)}>
                <div className="mark">
                  <I size={22} />
                </div>
                <h3>{String(title)}</h3>
                <p>{String(desc)}</p>
              </article>
            );
          })}
        </div>
      </section>
      <footer className="footer">
        <Logo />
        <p>CollabSpace · Freelance collaboration platform</p>
      </footer>
    </>
  );
}