# CollabSpace — Work in Orbit (React frontend)

A real API-connected frontend for the CollabSpace PERN monorepo. It is **not the original demo**: there are no sample accounts, simulated OTP codes, fake AI scores, simulated saves or mock data in the application. All data and mutations are sent to the Express API. Until the API exists, the landing, sign-in and registration pages render, but protected workspaces and data operations require the backend.

## Start locally (Windows PowerShell)
1. Extract the provided ZIP and copy the contents of its `frontend/` folder into your existing CollabSpace repository's `frontend/` folder. Do not replace your backend, database, or repository root.
2. Open the terminal in the repository root and run:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
npm run dev
```

Open http://localhost:5174. During development, the default API location is http://localhost:5001/api. Production builds default to the same-origin `/api` path; configure `VITE_API_BASE_URL` when the API is hosted elsewhere, or route `/api` to the backend with your hosting proxy. Edit `.env` for local development and restart Vite. Do not put secrets in VITE_ variables: they are bundled into browser JavaScript.
Run `npm run build` for TypeScript checking and a production bundle; `npm run preview` serves that bundle after build. Your deployment host must rewrite frontend routes to index.html to support direct links.

## Folder structure
- `src/api/`: all Axios requests; change these files when your Express API contract differs. No backend URLs in page components.
- `src/types/`: TypeScript models following the approved snake_case PostgreSQL schema and explicit joined response DTOs. No password hashes or auth token hashes are exposed.
- `src/components/common/`: shared visual elements, statuses, forms, project cards, countdown, match ring, reusable request states.
- `src/context/`: session and UI theme. Session is obtained from the server; only the backend creates/validates credentials.
- `src/hooks/`: cancellable query hook with refresh/polling, mutation hook with error/success feedback.
- `src/layouts/`: role-specific workspace navigation.
- `src/pages/`: auth, client, freelancer, admin and shared feature screens.
- `src/routes/`: React Router routes and frontend role guards.
- `src/styles/`: Ocean & Copper styles and responsive layouts.
- `src/utils/`: dates, currency, URL validation, labels and deadline helpers.

## Features
- Registration with one or both marketplace roles, login, email OTP verification/resend, logout, enable second role, authenticated role switch, forbidden/404 pages.
- Client: dashboard, project CRUD, application countdown, early application closure, proposal list/hiring/rejection/no hire, applicant ranking after applications close, freelancer search/profile.
- Freelancer: dashboard, search/filter/pagination, AI recommendations, apply/withdraw, assigned projects, skills and portfolio management.
- Shared: profile editor, project-specific conversation list and thread, unread counts, 15-second polling, submission links, revision feedback/resubmission, approval, completion request, two-sided reviews.
- Admin: dashboard statistics, user search/filter, project cancellation, skill add/edit. Admin account creation is server provisioning only. Activation/deactivation is not included because the approved schema has no is_active field.
- Light/dark theme and responsive app shell.

## Backend handoff
Read [API_CONTRACT.md](API_CONTRACT.md). These routes and response conventions are a **proposed integration contract** because the actual backend API has not been provided. Match the contract or modify just the API adapter (and types if your response DTO differs). Browser route guards and disabled buttons are UX, not security: Express must enforce permissions, ownership, deadlines, proposal uniqueness, hiring transaction and review eligibility.

The application assumes URL-based submissions (at least one file_url or submission_url) per the agreed schema. It does not provide an upload service. If you later want local file uploads, add backend storage and an upload API, then wire a file input to it. Project completion uses an explicit server endpoint, with the UI requiring all listed deliverables approved. The backend must make the final eligibility decision; confirm this completion rule with the team. AI recommendations are read from backend endpoints and never generated in the browser. No OpenRouter secret belongs here.

## Git workflow
Work on feature/project-setup or a dedicated frontend integration branch and commit the source, package lock and .env.example. Exclude node_modules, dist and .env. Share with your team via a reviewed pull request into dev.

## Verification
The TypeScript check and production build passed. A browser smoke test of the production bundle used temporary intercepted HTTP responses (not included in this project) to exercise landing, theme switching, password/OTP login, dashboard, project creation, applicants and AI rankings, discovery, proposal submission, AI project recommendations, profile and talent pages, chat send, revision requests, role guards, admin screens and 360px landing-page overflow. This checks frontend behavior against the proposed API, not actual database persistence, OTP delivery or AI model behavior. Actual end-to-end integration must be tested once Express is running. The design uses Google Fonts with system font fallbacks if the font service is inaccessible.
