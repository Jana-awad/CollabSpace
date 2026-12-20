import { useState, type SubmitEvent } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { authApi } from "../../api/auth";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import {
  Logo,
  ThemeToggle,
  Submit,
  Notice,
  LinkButton,
} from "../../components/common/UI";
import type { Role } from "../../types";
import { roleHome } from "../../utils/format";

interface VerifyState {
  email?: string;
  verificationToken?: string;
}

function AuthFrame({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="access">
      <div className="access-top">
        <Logo />
        <ThemeToggle />
      </div>
      <section className="project">
        <h1>{title}</h1>
        {children}
      </section>
    </div>
  );
}

export function Login() {
  const a = useAction();
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const session = await a.run(() =>
      authApi.login(trimmedEmail, password),
    );
    if (session) {
      setSession(session, trimmedEmail);
      const primaryRole = session.user?.role?.[0] ?? "freelancer";
      navigate(roleHome(primaryRole), { replace: true });
    }
  }

  return (
    <AuthFrame title="Welcome back.">
      <p>Sign in to your CollabSpace workspace.</p>
      <form onSubmit={submit}>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <Notice error={a.error} />
        <Submit busy={a.busy}>Sign in</Submit>
      </form>
      <p>
        Need to verify an account? <Link to="/verify">Verify email</Link>
      </p>
      <p>
        New to CollabSpace? <Link to="/register">Create an account</Link>
      </p>
    </AuthFrame>
  );
}

export function Register() {
  const a = useAction();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [role, setRole] = useState<Role>(
    params.get("role") === "client" ? "client" : "freelancer",
  );

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (password !== confirm) {
      a.setError("Passwords must match.");
      return;
    }
    const fullName = `${first.trim()} ${last.trim()}`.trim();
    const trimmedEmail = email.trim();
    const res = await a.run(() =>
      authApi.register({
        fullName,
        email: trimmedEmail,
        password,
        role,
      }),
    );
    if (res) {
      navigate("/verify", {
        state: {
          email: trimmedEmail,
          verificationToken: res.verificationToken,
        } satisfies VerifyState,
      });
    }
  }

  return (
    <AuthFrame title="Create your account.">
      <form onSubmit={submit}>
        <div className="form-grid">
          <label>
            First name
            <input
              required
              maxLength={100}
              value={first}
              onChange={(e) => setFirst(e.target.value)}
            />
          </label>
          <label>
            Last name
            <input
              required
              maxLength={100}
              value={last}
              onChange={(e) => setLast(e.target.value)}
            />
          </label>
        </div>
        <label>
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>How will you use CollabSpace?</legend>
          {(["freelancer", "client"] as Role[]).map((r) => (
            <label className="check" key={r}>
              <input
                type="radio"
                name="role"
                checked={role === r}
                onChange={() => setRole(r)}
              />
              {r === "client" ? "Hire talent" : "Work as a freelancer"}
            </label>
          ))}
        </fieldset>
        <label>
          Password (at least 8 characters)
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label>
          Confirm password
          <input
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        <Notice error={a.error} />
        <Submit busy={a.busy}>Create account</Submit>
      </form>
      <p>
        Already registered? <Link to="/login">Sign in</Link>
      </p>
    </AuthFrame>
  );
}

export function Verify() {
  const location = useLocation();
  const navigate = useNavigate();
  const a = useAction();
  const state = (location.state as VerifyState | null) || null;
  const [token, setToken] = useState(state?.verificationToken ?? "");

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = await a.run(
      () => authApi.verifyEmail(token.trim()),
      "Email verified. You can now sign in.",
    );
    if (res) {
      navigate("/login", { replace: true });
    }
  }

  return (
    <AuthFrame title="Verify your email.">
      <p>
        {state?.email
          ? `Enter the verification token for ${state.email} to activate your account.`
          : "Enter the verification token to activate your account."}
      </p>
      <form onSubmit={submit}>
        <label>
          Verification token
          <input
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste verification token"
          />
        </label>
        <Notice error={a.error} success={a.success} />
        <Submit busy={a.busy}>Verify email</Submit>
      </form>
      <LinkButton to="/login">Back to sign in</LinkButton>
    </AuthFrame>
  );
}