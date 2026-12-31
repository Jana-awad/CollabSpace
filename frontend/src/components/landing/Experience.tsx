import { useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
} from "motion/react";
import {
  BadgeCheck,
  BriefcaseBusiness,
  Check,
  ClipboardList,
  FileCheck2,
  KeyRound,
  LockKeyhole,
  MessagesSquare,
  Minus,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  UserCheck,
  Users,
} from "lucide-react";
import { Section } from "./Market";
import { ScoreRing, LinkButton } from "../common/UI";
import { useAuth } from "../../context/AuthContext";

export function Matching() {
  const [client, setClient] = useState(true);
  const reduce = useReducedMotion();
  return (
    <Section
      id="matching"
      kicker="AI matching"
      title="See where the fit comes from"
    >
      <div className="match-studio">
        <div>
          <div
            className="switches"
            role="group"
            aria-label="Matching perspective"
          >
            {["Client", "Freelancer"].map((label, i) => (
              <button
                key={label}
                aria-pressed={client === (i === 0)}
                onClick={() => setClient(i === 0)}
              >
                {label}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            <h3>
              {client ? "Compare applicants" : "Discover relevant projects"}
            </h3>
            <p>
              {client
                ? "Once applications close, compare proposals against your brief. Review the reasoning alongside skills, experience, timelines and price. You can hire manually even if AI is unavailable."
                : "Project suggestions can help you spot briefs that align with your skills. Check the budget, scope and deadline yourself. You can always browse open projects directly."}
            </p>
          </div>
          <a href="#process">Follow the collaboration process ↓</a>
        </div>
        <motion.div
          className="match-example"
          key={String(client)}
          initial={reduce ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <small>Illustration only · No live recommendation</small>
          <div className="match-graphic">
            <span>{client ? <ClipboardList /> : <Users />}</span>
            <ScoreRing score={client ? 86 : 74} illustrative />
            <span>
              <Sparkles />
            </span>
          </div>
          <strong>{client ? "Brief + proposal" : "Skills + project"}</strong>
          <p>
            {client
              ? "A portfolio shows relevant work. Confirm the delivery schedule before hiring."
              : "The brief calls for a familiar skill. Check the other requirements before applying."}
          </p>
        </motion.div>
      </div>
    </Section>
  );
}

const stages = [
  [
    ClipboardList,
    "Publish",
    "Set a scope, budget, required skills and two deadlines for applications and delivery.",
  ],
  [
    Send,
    "Apply",
    "Freelancers propose a price and timeline, with a proposal message explaining their approach.",
  ],
  [
    Sparkles,
    "Compare",
    "After applications close, review proposals side by side and optionally generate an AI ranking.",
  ],
  [
    UserCheck,
    "Hire",
    "Choose a freelancer, reject a proposal or close the project without hiring.",
  ],
  [
    MessagesSquare,
    "Communicate",
    "Agree on priorities, milestones and how to share progress.",
  ],
  [
    FileCheck2,
    "Deliver",
    "Share the finished files or a link and describe what is ready for review.",
  ],
  [
    RefreshCw,
    "Revise",
    "Give specific feedback, update the work and submit the revision.",
  ],
  [
    Check,
    "Approve",
    "Check each deliverable against the brief before marking the project complete.",
  ],
  [
    Star,
    "Review",
    "Reflect on the collaboration and share feedback on the finished work.",
  ],
] as const;

export function Lifecycle() {
  const track = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({
    target: track,
    offset: ["start 70%", "end 60%"],
  });
  const reduce = useReducedMotion();
  return (
    <Section
      id="process"
      kicker="How it works"
      title="From discovery to delivery"
    >
      <div className="journey">
        <div className="journey-art" aria-hidden="true">
          <div>
            <Sparkles size={44} />
            <span>Work in Orbit</span>
          </div>
          <motion.i style={{ scale: reduce ? 1 : scrollYProgress }} />
        </div>
        <ol ref={track}>
          <li className="connection" aria-hidden="true">
            <motion.div style={{ scaleY: reduce ? 1 : scrollYProgress }} />
          </li>
          {stages.map(([Icon, label, copy], i) => (
            <motion.li
              key={label}
              initial={reduce ? false : { opacity: 0.45, x: 8 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.45 }}
            >
              <div className="mark">
                <Icon size={21} />
              </div>
              <div>
                <h3>
                  <small>0{i + 1}</small> {label}
                </h3>
                <p>{copy}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

export function Roles() {
  const { user } = useAuth();
  return (
    <Section
      id="workspaces"
      kicker="Workspace previews"
      title="Two sides of a project"
    >
      <div className="roles-preview">
        {(["client", "freelancer"] as const).map((role) => {
          const client = role === "client";
          return (
            <article key={role}>
              <span className="eyebrow">
                {client ? <BriefcaseBusiness size={20} /> : <Users size={20} />}{" "}
                {role}
              </span>
              <h3>
                {client ? "Bring a brief to life" : "Build your body of work"}
              </h3>
              <p>
                {client
                  ? "Keep your projects, deadlines and applicants together."
                  : "Move between discovery, proposals and your portfolio."}
              </p>
              <div className="workspace-sample">
                <div>
                  <i />
                  <i />
                  <i /> {client ? "Client" : "Freelancer"} overview
                </div>
                {(client
                  ? ["My projects", "Find talent", "Review applicants"]
                  : ["Discover projects", "My proposals", "Portfolio"]
                ).map((line, i) => (
                  <div key={line}>
                    <span>0{i + 1}</span>
                    {line}
                  </div>
                ))}
              </div>
              {(!user || user.role.includes(role)) && (
                <LinkButton
                  to={
                    user ? "/" + role + "/dashboard" : "/register?role=" + role
                  }
                >
                  {user
                    ? "Open workspace"
                    : client
                      ? "Join as a client"
                      : "Join as a freelancer"}
                </LinkButton>
              )}
            </article>
          );
        })}
      </div>
    </Section>
  );
}

const questions = [
  [
    "Can I hire and freelance with one account?",
    "Yes. Select both roles when you register. Use the workspace selector to switch between the roles assigned to your account.",
  ],
  [
    "When can I choose a freelancer?",
    "Once the application deadline passes, you can compare proposals and make a hiring decision. You can also close a project without hiring.",
  ],
  [
    "Do I have to follow an AI suggestion?",
    "No. Recommendations are optional. Read the proposal and compare experience, price and timing before deciding.",
  ],
  [
    "Who can see freelancer profiles?",
    "The talent directory and detailed freelancer profiles require a signed-in client account. The public gallery displays selected demo artwork.",
  ],
  [
    "How do I sign in?",
    "Verify your email after registration. At sign-in, enter your email and password, then the six-digit code sent to your inbox.",
  ],
  [
    "Can I withdraw a proposal?",
    "You can withdraw a pending proposal from My proposals. Review the project and your bid before submitting.",
  ],
];

export function Trust() {
  const [open, setOpen] = useState<number | null>(null);
  const reduce = useReducedMotion();
  return (
    <>
      <Section
        id="trust"
        kicker="Account protection"
        title="You stay in control"
      >
        <div className="trust-grid">
          {(
            [
              [
                BadgeCheck,
                "Verified email",
                "Confirm access to your email when you create an account.",
              ],
              [
                KeyRound,
                "One-time codes",
                "Complete password sign-in with a six-digit code sent by email.",
              ],
              [
                LockKeyhole,
                "Role-based access",
                "Your assigned roles determine which tools and records you can open.",
              ],
              [
                UserCheck,
                "Human decisions",
                "Clients decide whom to hire. A score never accepts a proposal.",
              ],
            ] as const
          ).map(([Icon, title, copy]) => (
            <div key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          ))}
        </div>
      </Section>
      <Section id="faq" kicker="FAQ" title="Common questions">
        <div>
          {questions.map(([question, answer], i) => (
            <div className="question" key={question}>
              <h3>
                <button
                  aria-expanded={open === i}
                  aria-controls={"answer-" + i}
                  onClick={() => setOpen(open === i ? null : i)}
                >
                  {question}
                  {open === i ? <Minus /> : <Plus />}
                </button>
              </h3>
              <div id={"answer-" + i}>
                <AnimatePresence initial={false}>
                  {open === i && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: reduce ? 0 : 0.24 }}
                    >
                      <p>{answer}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
