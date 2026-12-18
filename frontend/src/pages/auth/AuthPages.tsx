import { useState, type FormEvent } from "react";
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
  Button,
  LinkButton,
} from "../../components/common/UI";
import type { Challenge, Role } from "../../types";
import { roleHome } from "../../utils/format";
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
  const a = useAction(),
    navigate = useNavigate();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const c = await a.run(() => authApi.login(email.trim(), password));
    if (c) navigate("/verify", { state: c });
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
        <Submit busy={a.busy}>Continue</Submit>
      </form>
      <p>
        New to CollabSpace? <Link to="/register">Create an account</Link>
      </p>
    </AuthFrame>
  );
}
export function Register() {
  const a = useAction(),
    navigate = useNavigate(),
    [params] = useSearchParams();
  const [first, setFirst] = useState(""),
    [last, setLast] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [roles, setRoles] = useState<Role[]>([
      params.get("role") === "client" ? "client" : "freelancer",
    ]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!roles.length) {
      a.setError("Select at least one marketplace role.");
      return;
    }
    if (password !== confirm) {
      a.setError("Passwords must match.");
      return;
    }
    const c = await a.run(() =>
      authApi.register({
        first_name: first.trim(),
        last_name: last.trim(),
        email: email.trim(),
        password,
        role: roles,
      }),
    );
    if (c) navigate("/verify", { state: c });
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
          {(["client", "freelancer"] as Role[]).map((r) => (
            <label className="check" key={r}>
              <input
                type="checkbox"
                checked={roles.includes(r)}
                onChange={(e) =>
                  setRoles((x) =>
                    e.target.checked ? [...x, r] : x.filter((v) => v !== r),
                  )
                }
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
  const location = useLocation(),
    navigate = useNavigate(),
    { setSession } = useAuth(),
    a = useAction();
  const [challenge, setChallenge] = useState<Challenge | null>(
      (location.state as Challenge) || null,
    ),
    [code, setCode] = useState("");
  if (!challenge)
    return (
      <AuthFrame title="Verification">
        <p>Start an authentication request to receive a code.</p>
        <LinkButton to="/login">Sign in</LinkButton>
      </AuthFrame>
    );
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    const s = await a.run(() => authApi.verify(challenge.challenge_id, code));
    if (s) {
      setSession(s);
      navigate(roleHome(s.user.role[0]), { replace: true });
    }
  }
  async function resend() {
    if (!challenge) return;
    const c = await a.run(
      () => authApi.resend(challenge.challenge_id),
      "Verification code sent.",
    );
    if (c) {
      setChallenge(c);
      setCode("");
    }
  }
  return (
    <AuthFrame title="Check your email.">
      <p>Enter the one-time code sent to {challenge.email}.</p>
      <form onSubmit={submit}>
        <label>
          Verification code
          <input
            className="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
        </label>
        <Notice error={a.error} success={a.success} />
        <Submit busy={a.busy}>Verify & sign in</Submit>
      </form>
      <Button variant="outline" disabled={a.busy} onClick={() => void resend()}>
        Resend code
      </Button>
      <Link to="/login">Back to sign in</Link>
    </AuthFrame>
  );
}
