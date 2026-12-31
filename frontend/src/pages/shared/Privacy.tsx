import { Link } from "react-router-dom";
import { Logo, ThemeToggle } from "../../components/common/UI";

export default function Privacy() {
  return (
    <div className="access">
      <div className="access-top">
        <Logo />
        <ThemeToggle />
      </div>

      <main
        className="project"
        style={{
          width: "min(900px, 100%)",
          margin: "30px auto",
          padding: "32px",
          lineHeight: 1.8,
        }}
      >
        <Link to="/">← Back to home</Link>

        <h1>Privacy Policy</h1>
        <p>Last updated: December 31, 2026</p>

        <h2>1. About CollabSpace</h2>
        <p>
          CollabSpace is an educational freelance collaboration platform that
          connects clients and freelancers and supports project discovery,
          hiring and collaboration.
        </p>

        <h2>2. Information We Collect</h2>
        <p>
          We collect information necessary to provide the platform's features,
          including:
        </p>

        <ul>
          <li>Names, email addresses and account roles.</li>
          <li>Account credentials stored as password hashes.</li>
          <li>Professional profiles, skills and portfolios.</li>
          <li>Projects, proposals and deliverables.</li>
          <li>Messages and collaboration information.</li>
          <li>Uploaded profile and portfolio images.</li>
        </ul>

        <h2>3. How We Use Information</h2>
        <ul>
          <li>Create and manage user accounts.</li>
          <li>Authenticate users and verify email addresses.</li>
          <li>Connect clients and freelancers.</li>
          <li>Support project management and communication.</li>
          <li>Generate AI-assisted recommendations.</li>
          <li>Maintain platform security.</li>
        </ul>

        <h2>4. Email and Google API Services</h2>
        <p>
          CollabSpace uses the Gmail API to send transactional emails, such as
          account verification messages and one-time login codes.
        </p>

        <p>
          Gmail access is authorized through the platform's dedicated sender
          account. CollabSpace requests permission to send emails and does not
          request permission to read or delete messages from users' Gmail
          accounts.
        </p>

        <p>
          Google API data is used only for the authorized email delivery
          functionality.
        </p>

        <h2>5. Artificial Intelligence</h2>
        <p>
          CollabSpace uses OpenRouter and its underlying AI providers to
          generate project and freelancer recommendations.
        </p>

        <p>
          Relevant professional information, including project descriptions,
          skills, experience, portfolio details and proposal information, may be
          processed by these services when matching is requested.
        </p>

        <p>
          AI recommendations are advisory. Final hiring decisions remain with
          the client.
        </p>

        <h2>6. Third-Party Services</h2>
        <p>
          CollabSpace uses external services to support its functionality,
          including:
        </p>

        <ul>
          <li>Render for application hosting.</li>
          <li>Neon for PostgreSQL database hosting.</li>
          <li>Google Gmail API for email delivery.</li>
          <li>OpenRouter for AI-assisted matching.</li>
        </ul>

        <h2>7. Data Security</h2>
        <p>
          CollabSpace implements security measures including password hashing,
          email verification, one-time login codes, access tokens and role-based
          authorization. However, no online service can guarantee absolute
          security.
        </p>

        <h2>8. Cookies and Local Storage</h2>
        <p>
          CollabSpace uses authentication cookies to maintain sessions and
          browser storage to remember preferences such as the selected visual
          theme.
        </p>

        <h2>9. Data Retention and User Requests</h2>
        <p>
          Account and collaboration information is stored to support the
          platform's functionality. Users may contact the project team to
          request access, correction or deletion of their personal information.
        </p>

        <h2>10. Contact Us</h2>
        <p>For privacy-related questions or requests, contact:</p>

        <a href="mailto:collabspace.workspace@gmail.com">
          collabspace.workspace@gmail.com
        </a>

        <h2>11. Changes to This Policy</h2>
        <p>
          This policy may be updated as CollabSpace evolves. Changes will be
          reflected on this page.
        </p>
      </main>
    </div>
  );
}
