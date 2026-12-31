# CS-86 — Regression Testing

## 1. Overview

Project: CollabSpace
Date: December 27, 2026
Tester: Jana Awad
Environment: Local development
Branch: CS-86-regression-qa

## 2. Objective

Verify that existing CollabSpace features continue to
function correctly after frontend and backend integration
and recent bug fixes.

## 3. Testing Tools

- Postman
- Swagger
- Browser Developer Tools
- TypeScript Compiler
- Docker
- PostgreSQL
- Mailpit

## 4. Build Verification

Initial verification before the CS-113 fixes:

| Test                             | Result |
| -------------------------------- | ------ |
| Backend dependency installation  | PASS   |
| Backend TypeScript compilation   | PASS   |
| Backend production build         | PASS   |
| Frontend dependency installation | PASS   |
| Frontend TypeScript compilation  | PASS   |
| Frontend production build        | PASS   |
| Database connection              | PASS   |
| Backend health endpoint          | PASS   |
| Swagger accessibility            | PASS   |
| Frontend accessibility           | PASS   |

## 5. Functional Regression Tests

### Authentication

| ID      | Test Scenario                    | Result  |
| ------- | -------------------------------- | ------- |
| AUTH-01 | Register a new account           | Pending |
| AUTH-02 | Verify email                     | Pending |
| AUTH-03 | Login using OTP                  | Pending |
| AUTH-04 | Access correct role dashboard    | Pending |
| AUTH-05 | Switch between permitted roles   | Pending |
| AUTH-06 | Logout redirects to homepage     | Pending |
| AUTH-07 | Back to home from login/register | Pending |

### Profiles and Portfolios

| ID      | Test Scenario               | Result  |
| ------- | --------------------------- | ------- |
| PROF-01 | Retrieve and update profile | Pending |
| PROF-02 | Upload profile image        | Pending |
| PROF-03 | Add and update skills       | Pending |
| PROF-04 | Create portfolio item       | Pending |
| PROF-05 | Update portfolio item       | Pending |
| PROF-06 | Delete portfolio item       | Pending |
| PROF-07 | Browse freelancer profiles  | Pending |

### Projects and Proposals

| ID      | Test Scenario                 | Result  |
| ------- | ----------------------------- | ------- |
| PROJ-01 | Create project                | Pending |
| PROJ-02 | Edit project                  | Pending |
| PROJ-03 | Delete project                | Pending |
| PROJ-04 | Search and filter projects    | Pending |
| PROJ-05 | Display application countdown | Pending |
| PROP-01 | Submit proposal               | Pending |
| PROP-02 | Withdraw proposal             | Pending |
| PROP-03 | Retrieve project applicants   | Pending |
| PROP-04 | Accept proposal               | Pending |
| PROP-05 | Reject proposal               | Pending |

### AI Matching

| ID    | Test Scenario                                   | Result  |
| ----- | ----------------------------------------------- | ------- |
| AI-01 | Generate freelancer recommendations             | Pending |
| AI-02 | Display project recommendations                 | Pending |
| AI-03 | Display match scores and explanations           | Pending |
| AI-04 | Prevent matching before deadline on client side | Pending |
| AI-05 | Handle unavailable AI service                   | Pending |

### Chat and Deliverables

| ID      | Test Scenario        | Result  |
| ------- | -------------------- | ------- |
| CHAT-01 | Open conversation    | Pending |
| CHAT-02 | Send messages        | Pending |
| CHAT-03 | Retrieve messages    | Pending |
| DEL-01  | Submit deliverable   | Pending |
| DEL-02  | Request revision     | Pending |
| DEL-03  | Resubmit deliverable | Pending |
| DEL-04  | Approve deliverable  | Pending |
| DEL-05  | Complete project     | Pending |

### Administration

| ID       | Test Scenario             | Result  |
| -------- | ------------------------- | ------- |
| ADMIN-01 | View dashboard statistics | Pending |
| ADMIN-02 | Retrieve and search users | Pending |
| ADMIN-03 | Retrieve projects         | Pending |
| ADMIN-04 | Cancel project            | Pending |
| ADMIN-05 | Manage skills catalog     | Pending |

### Reviews and Ratings

| ID     | Test Scenario                | Result  |
| ------ | ---------------------------- | ------- |
| REV-01 | Submit client review         | Pending |
| REV-02 | Submit freelancer review     | Pending |
| REV-03 | Retrieve ratings and reviews | Pending |
| REV-04 | Prevent duplicate reviews    | Pending |

### User Interface

| ID    | Test Scenario            | Result  |
| ----- | ------------------------ | ------- |
| UI-01 | Light mode               | Pending |
| UI-02 | Dark mode                | Pending |
| UI-03 | Responsive layout        | Pending |
| UI-04 | Navigation between pages | Pending |
| UI-05 | Loading and error states | Pending |
| UI-06 | Smooth logout transition | Pending |

## 6. Reported Defects

| Issue                                          | Fix                              | Reference |
| ---------------------------------------------- | -------------------------------- | --------- |
| Logout caused a visual flash                   | Removed full-page reload         | CS-113    |
| Logout redirected to login instead of homepage | Distinguished intentional logout | CS-113    |
| Missing homepage navigation on auth pages      | Added Back to home links         | CS-113    |

Regression verification of these fixes must be recorded
after merging CS-113.

## 7. Known Limitations

- Backend npm audit reported three moderate vulnerabilities
  involving swagger-jsdoc dependencies.
- Frontend npm audit reported zero vulnerabilities.
- Frontend production build completed with dependency warnings.
- AI functionality depends on OpenRouter availability.
- Chat uses polling instead of WebSockets.
- Mailpit is used for local email testing.
- Reviews and ratings require final integration verification.
- Backend automated test script is not configured.

## 8. Conclusion

Initial backend and frontend build verification passed.

Final functional regression results must be completed
before confirming release readiness.

Authorization and deadline testing are tracked separately
under CS-85.
