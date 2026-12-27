import { Eye, EyeOff, KeyRound, MailCheck, ShieldCheck } from "lucide-react";
import { OrbitScene } from "../../components/common/OrbitScene";
import { useState, useEffect, type SubmitEvent } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { authApi, type LoginChallenge } from "../../api/auth";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import {
  Logo,
  ThemeToggle,
  Submit,
  Notice,
  LinkButton,
  Button,
} from "../../components/common/UI";
import type { MarketplaceRole } from "../../types";
import { roleHome } from "../../utils/format";

interface VerifyState {
  email?: string;
}

function AuthFrame({
  title,
  children,
  step,
}: {
  title: string;
  step?: "code" | "email" | "password";
  children: React.ReactNode;
}) {
  return (
    <div className="access">
      <div className="access-top">
        <Logo />
        <ThemeToggle />
      </div>
      <div className="auth-panel">
        <div className="auth-art">
          <OrbitScene compact />
          <h2>Work in Orbit.</h2>
          <p>
            Where talent meets opportunity.
            <br />
            Where ideas become reality.
          </p>
        </div>
        <section className="project">
          {step && (
            <div className="auth-step">
              {step === "code" ? (
                <KeyRound />
              ) : step === "email" ? (
                <MailCheck />
              ) : (
                <ShieldCheck />
              )}
              {step === "code"
                ? "Sign in / 2 of 2"
                : step === "email"
                  ? "Account activation"
                  : "Sign in / 1 of 2"}
            </div>
          )}
          <h1>{title}</h1>
          {children}
        </section>
      </div>
    </div>
  );
}

export function Login() {
  const a = useAction();
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Store the current OTP challenge and the entered code.
  const [reveal, setReveal] = useState(false);
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null);

  // Stores the six-digit OTP entered by the user
  const [code, setCode] = useState("");

  // Used to display the expiry time and resend cooldown.
  const [now, setNow] = useState(Date.now());
  const [resendAt, setResendAt] = useState(0);

  useEffect(() => {
    if (!challenge) return;

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    // Stop the timer when the OTP screen is closed.
    return () => window.clearInterval(timer);
  }, [challenge]);

  //Displays how long the current OTP remains valid
  const secondsLeft = challenge
    ? Math.max(0, Math.ceil((Date.parse(challenge.expires_at) - now) / 1000))
    : 0;

  //Prevents immediate repeated resend requests
  const resendSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));

  const expired = secondsLeft === 0;

  // Save a new challenge and start the resend cooldown.
  function acceptChallenge(next: LoginChallenge) {
    const currentTime = Date.now();

    setReveal(false);
    setChallenge(next);
    setCode("");
    setPassword("");
    setNow(currentTime);
    setResendAt(currentTime + 30000);
  }

  // Step 1: Check credentials and request the login OTP.
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const result = await a.run(() => authApi.login(email.trim(), password));

    if (!result) return;

    if (result.requires_otp && result.challenge_id) {
      acceptChallenge(result);
    } else {
      a.setError("Unable to start login verification.");
    }
  }

  // Step 2: Verify the OTP before creating a frontend session.
  // Sends the OTP to the backend
  async function verifyCode(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!challenge) return;

    if (expired) {
      a.setError("Your code has expired. Please sign in again.");
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      a.setError("Enter a valid six-digit code.");
      return;
    }

    const session = await a.run(() =>
      authApi.verifyLoginOtp(challenge.challenge_id, code),
    );

    if (!session) return;

    if (!session.accessToken) {
      a.setError("Unable to create an authenticated session.");
      return;
    }

    // Use the validated and normalized user from AuthContext.
    const signedInUser = setSession(session, challenge.email);

    if (!signedInUser || signedInUser.role.length === 0) {
      a.setError("Unable to create an authenticated session.");
      return;
    }

    // Redirect according to the user's permitted role.
    const primaryRole = signedInUser.role[0];

    setCode("");
    // Only restore discovery links that belong to this verified session.
    const destination = location.state?.destination;
    const allowed =
      (destination === "/client/talent" &&
        signedInUser.role.includes("client")) ||
      (destination === "/freelancer/discover" &&
        signedInUser.role.includes("freelancer"));
    navigate(
      allowed
        ? { pathname: destination, search: location.state.search }
        : roleHome(primaryRole),
      { replace: true },
    );
  }

  // Request a replacement login code.
  async function resendCode() {
    if (!challenge || expired || resendSeconds > 0) return;

    const result = await a.run(
      () => authApi.resendLoginOtp(challenge.challenge_id),
      "A new login code has been sent to your email.",
    );

    if (result) {
      // Resending returns a new challenge ID.
      acceptChallenge(result);
    }
  }

  // Return to the email and password form.
  function backToLogin() {
    setChallenge(null);
    setCode("");
    setPassword("");
    a.setError("");
  }

  // Display the OTP screen after successful password validation.
  if (challenge) {
    return (
      <AuthFrame step="code" title="Verify your login.">
        <p>Enter the six-digit code sent to {challenge.email}.</p>

        {expired ? (
          <Notice error="Your code has expired. Please sign in again." />
        ) : (
          <p>Code expires in {secondsLeft} seconds.</p>
        )}

        <form onSubmit={verifyCode}>
          <label>
            Verification code
            <input
              type="text"
              autoFocus
              className="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="000000"
              required
              disabled={expired || a.busy}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ""))}
            />
          </label>

          <Notice error={a.error} success={a.success} />

          <Button type="submit" disabled={a.busy || expired}>
            {a.busy ? "Please wait..." : "Verify and sign in"}
          </Button>

          <Button
            variant="outline"
            disabled={a.busy || expired || resendSeconds > 0}
            onClick={() => void resendCode()}
          >
            {resendSeconds > 0
              ? `Resend code (${resendSeconds}s)`
              : "Resend code"}
          </Button>

          <Button variant="outline" disabled={a.busy} onClick={backToLogin}>
            Back to sign in
          </Button>
        </form>
      </AuthFrame>
    );
  }

  // Display the normal sign-in form before requesting an OTP.
  return (
    <AuthFrame step="password" title="Welcome back.">
      <Link to="/" className="back-home">
        ← Back to home
      </Link>
      <p>Sign in to your CollabSpace workspace.</p>

      <form onSubmit={submit}>
        <label>
          Email
          <input
            type="email"
            maxLength={150}
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <div className="password-entry">
          <label htmlFor="current-password">Password</label>
          <input
            id="current-password"
            type={reveal ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            aria-label={reveal ? "Hide password" : "Show password"}
            aria-pressed={reveal}
            onClick={() => setReveal(!reveal)}
          >
            {reveal ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>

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
  // Store all selected marketplace roles.
  const [roles, setRoles] = useState<MarketplaceRole[]>([
    params.get("role") === "client" ? "client" : "freelancer",
  ]);

  // Add or remove a role when a checkbox is selected.
  function toggleRole(role: MarketplaceRole) {
    if (roles.includes(role)) {
      setRoles(roles.filter((r) => r !== role));
    } else {
      setRoles([...roles, role]);
    }
  }

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    // The user must select at least one marketplace role.
    if (roles.length === 0) {
      a.setError("Please select at least one role.");
      return;
    }

    if (!first.trim() || !last.trim()) {
      a.setError("Enter your first and last name.");
      return;
    }
    if (password !== confirm) {
      a.setError("Passwords must match.");
      return;
    }
    const fullName = `${first.trim()} ${last.trim()}`.trim();
    if (fullName.length > 120) {
      a.setError("Full name must be 120 characters or fewer.");
      return;
    }
    const trimmedEmail = email.trim();
    const res = await a.run(() =>
      authApi.register({
        fullName,
        email: trimmedEmail,
        password,
        roles,
      }),
    );
    if (res) {
      // The verification token is delivered by email.
      navigate("/verify", {
        state: {
          email: trimmedEmail,
        } satisfies VerifyState,
      });
    }
  }

  return (
    <AuthFrame title="Create your account.">
      <Link to="/" className="back-home">
        ← Back to home
      </Link>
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
            maxLength={150}
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>How will you use CollabSpace?</legend>

          {(["freelancer", "client"] as MarketplaceRole[]).map((r) => (
            <label className="check" key={r}>
              <input
                type="checkbox"
                name="roles"
                value={r}
                checked={roles.includes(r)}
                onChange={() => toggleRole(r)}
              />

              {r === "client" ? "Hire talent" : "Work as a freelancer"}
            </label>
          ))}

          <p>You can select one or both roles.</p>
        </fieldset>
        <label>
          Password (at least 8 characters)
          <input
            type="password"
            autoComplete="new-password"
            maxLength={128}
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
            maxLength={128}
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

  const [token, setToken] = useState("");
  const [email, setEmail] = useState(
    state?.email ?? new URLSearchParams(location.search).get("email") ?? "",
  );

  // Verify the registration email using the received token.
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!token.trim()) {
      a.setError("Enter your verification token.");
      return;
    }
    const res = await a.run(() => authApi.verifyEmail(token.trim()));

    if (res) {
      navigate("/login", { replace: true });
    }
  }

  // Request a new registration verification email.
  async function resendEmail(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const res = await a.run(
      () => authApi.resendVerification(email.trim()),
      "If the account is eligible, a verification email has been sent.",
    );

    if (res) {
      setToken("");
    }
  }

  return (
    <AuthFrame step="email" title="Verify your email.">
      <p>
        Enter the verification token sent to your email to activate your
        account.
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

        <Submit busy={a.busy}>Verify email</Submit>
      </form>

      <p>Didn't receive the verification email?</p>

      <form onSubmit={resendEmail}>
        <label>
          Email
          <input
            type="email"
            maxLength={150}
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <Button type="submit" variant="outline" disabled={a.busy}>
          Resend verification email
        </Button>
      </form>

      <Notice error={a.error} success={a.success} />

      <LinkButton to="/login">Back to sign in</LinkButton>
    </AuthFrame>
  );
}
