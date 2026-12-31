# Frontend ↔ Express API contract

This is a proposed contract for the frontend delivered here; it is not a claim that your existing backend already implements these endpoints. The development base URL defaults to `http://localhost:5001/api`; production defaults to the same-origin `/api` path. Set `VITE_API_BASE_URL` to use a separately hosted API, or configure the production host to proxy `/api` to the backend. All paths below are relative to that base. The frontend accepts either the response body directly or a single `{ "data": ... }` envelope. Return JSON for successes except no-content responses. Error bodies: `{ "message": "Human-readable error" }` (HTTP 400, 401, 403, 404, 409, 500 as appropriate). Dates: ISO 8601 UTC strings; decimals: JSON number or numeric string. Always return integer IDs.

## Cookie session and security
Use a server-issued HTTP-only authenticated session cookie. Axios sends credentials. For local development allow exact origin http://localhost:5174 with credentials and use compatible cookie settings. Browser and API must use consistent localhost hostnames. In production use HTTPS, secure cookies and CSRF protections appropriate to your deployment; if the server requires a CSRF token, add its header to src/api/http.ts. No credentials or OTP are stored locally. The public registration API never grants admin roles, and OTP must complete before creating a session. Server must enforce membership/ownership even if the UI hides buttons.

## Response models
Types in src/types/index.ts are the contract. All business foreign keys use users_info.id, not users_account.id. Account credentials are never transmitted in response DTOs. The backend should join display information when requested:
- Session: `{user: UserInfo}`; use canonical account roles, no password_hash/passwordHash.
- PublicUser: profile-safe fields, no email, account_id or secrets; optional skills.
- Profile: PublicUser plus skills (UserSkill[] with optional skill: Skill), portfolio_items, reviews and average_rating.
- Project: project columns plus skills: Skill[], optional client: PublicUser, proposal_count, accepted_proposal: Proposal|null and my_proposal: Proposal|null (the caller's own proposal). Never expose other applicants to non-owners.
- Proposal: proposal columns plus freelancer: PublicUser for client owners and project for own proposal views.
- Match: ai_matches columns plus project for project_match or user for freelancer_match; user_id is the freelancer's users_info.id in both cases.
- Conversation: conversation columns plus project, client, freelancer, unread_count and last_message. Only participants may see it.
- Review: review columns plus reviewer/reviewee and optional project.
- Pagination: `{items: [], total: number, page: number, limit: number}` (1-based).
- Empty collections must be [] (not null).
- Session challenges: `{challenge_id: string, email: string, expires_at: string}`. Use an opaque challenge ID (server maps it to auth_tokens), not the OTP or its hash. A new challenge may be returned by resend.
- AdminStats: user_count, project_count, active_project_count, completed_project_count, freelancer_count, client_count.

## Authentication (src/api/auth.ts)
| Method | Path | Body | Response |
|---|---|---|---|
| GET | /auth/me | — | Session or 401 |
| POST | /auth/register | first_name, last_name, email, password, role: Role[] | Challenge |
| POST | /auth/login | email, password | Challenge |
| POST | /auth/verify-otp | challenge_id, code (6 digits) | Session + session cookie |
| POST | /auth/resend-otp | challenge_id | Challenge |
| POST | /auth/logout | — | 204 |
| PATCH | /auth/roles | role: Role[] (enable other marketplace role only) | updated Session |

Registration + OTP creates the account/profile consistently in a transaction; backend owns password hashing, OTP hashing, expiry, resend/rate limiting, and login authorization. Admin provisioning is separate. Do not duplicate hashes in users_info.

## Profiles and skills (src/api/profiles.ts)
| Method | Path | Inputs | Response |
|---|---|---|---|
| GET | /profiles/me | — | Profile |
| GET | /profiles/:id | — | Profile |
| PATCH | /profiles/me | first_name, last_name, profile_image_url, bio, professional_title, years_of_experience, availability_status | UserInfo |
| GET | /skills | — | Skill[] |
| PUT | /profiles/me/skills | {skills:[{skill_id,proficiency_level}]} | UserSkill[] |
| POST | /profiles/me/portfolio | title, description, project_url, image_url | PortfolioItem |
| PATCH | /profiles/me/portfolio/:id | same fields | PortfolioItem |
| DELETE | /profiles/me/portfolio/:id | — | 204 |
| GET | /freelancers | search, skill_id, page, limit | Page<PublicUser> |

Only the profile owner may edit. Update account full_name together with profile names. Email is displayed but not edited by this frontend.

## Projects, proposals and AI (src/api/projects.ts)
| Method | Path | Inputs | Response |
|---|---|---|---|
| GET | /projects | search, category, skill_id, min_budget, max_budget, page, limit | Page<Project> |
| GET | /projects/mine | role=client/freelancer | Project[] |
| GET | /projects/:id | — | Project |
| POST | /projects | ProjectInput: title, description, category, budget, currency, application_deadline, delivery_deadline, skill_ids | Project |
| PATCH | /projects/:id | same ProjectInput | Project |
| DELETE | /projects/:id | — | 204 |
| PATCH | /projects/:id/status | status: cancelled | Project |
| POST | /projects/:id/complete | — | Project |
| GET | /proposals/mine | — | Proposal[] |
| GET | /projects/:id/proposals | — | Proposal[] |
| POST | /projects/:id/proposals | cover_letter, proposed_price, estimated_duration_days | Proposal |
| PATCH | /proposals/:id/status | status: withdrawn, accepted or rejected | Proposal |
| GET | /projects/:id/matches | — | AiMatch[] (freelancer_match) |
| GET | /matches/projects | — | AiMatch[] (project_match) |

Project discovery must return open unexpired projects not owned by the caller. /projects/mine client returns owned projects, freelancer returns assigned projects. The backend performs deadline transitions and transactionally enforces acceptance of one pending applicant after closure, no self-apply, no duplicate acceptance/proposals, and updates related statuses. A cancelled project is read-only; delete only when allowed by backend policy. AI applicant matching only after applications close and only eligible applicants; project matching only open projects. Return [] with no eligible applicants, 503 when AI fails (manual review remains available). The backend calls OpenRouter and saves scores and explanations in ai_matches.

## Collaboration (src/api/collaboration.ts)
| Method | Path | Inputs | Response |
|---|---|---|---|
| GET | /conversations | role=client/freelancer | Conversation[] |
| POST | /conversations | project_id, freelancer_id | Conversation (find or create) |
| GET | /conversations/:id/messages | — | Message[] oldest first |
| POST | /conversations/:id/messages | content | Message |
| PATCH | /conversations/:id/read | {} | 204 |
| GET | /projects/:id/deliverables | — | Deliverable[] |
| POST | /projects/:id/deliverables | title, description, file_url, submission_url | Deliverable |
| PATCH | /deliverables/:id/resubmit | same deliverable input | Deliverable |
| PATCH | /deliverables/:id/review | status: approved OR revision_requested, revision_feedback when required | Deliverable |
| GET | /reviews/mine | — | Review[] given and received |
| GET | /projects/:id/reviews | — | Review[] |
| POST | /projects/:id/reviews | reviewee_id, rating (1–5), comment | Review |

Conversation participant and proposal/assignment relation checked by backend. Mark only incoming messages read. Every message and deliverable belongs to the specific project/conversation, never a shared global demo thread. Deliverable resubmission updates the record, no version column. Only hired freelancer submits; only owning client reviews. Completion conditions and authorization enforced by server. Reviews only after completed projects, one per reviewer, no self-review, correct counterpart.

## Admin (src/api/admin.ts)
| Method | Path | Inputs | Response |
|---|---|---|---|
| GET | /admin/stats | — | AdminStats |
| GET | /admin/users | search, role, page, limit | Page<UserInfo> |
| GET | /admin/projects | search, status, page, limit | Page<Project> |
| PATCH | /admin/projects/:id/cancel | {} | Project |
| POST | /admin/skills | name | Skill |
| PATCH | /admin/skills/:id | name | Skill |

Admin authorization must be enforced on every endpoint. No account activation or access to private messages. Do not expose credentials. Preserve referenced skills.

## Suggested backend integration sequence
1. Session/auth endpoints and CORS.
2. Skill catalog and profile.
3. Projects + proposals, then matching.
4. Chat and deliverables.
5. Reviews and admin.

For each feature compare the browser Network request with this contract, align Express responses, then test with a real database. Frontend build passing does not prove API integration.
