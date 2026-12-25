# CS-121 - Authentication Security QA

## General Information

- Project: CollabSpace
- Task: CS-121
- Tester: Rayyan Mreiheil
- Report date: December 25, 2026
- Branch: CS-121-auth-followup-qa

## Objective

Verify two-step authentication, OTP security,
token rotation, session handling, user identity,
and multi-role access restrictions.

## Test Environment

- Frontend: React and TypeScript
- Backend: Node.js and Express
- Database: PostgreSQL 17
- Database environment: Docker
- Local email testing: Mailpit
- Testing tools: Postman, PowerShell, and web browser

## Test Results

| ID | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| TC-01 | Dual-role registration | 201 Created | 201 Created | PASS |
| TC-02 | Different account and profile IDs | Separate IDs | Account 59, Profile 60 | PASS |
| TC-03 | Unverified account login | 403 Forbidden | 403 Forbidden | PASS |
| TC-04 | Incorrect password | 401 Unauthorized | 401 Unauthorized | PASS |
| TC-05 | Concurrent email verification | One successful request | One successful request | PASS |
| TC-06 | Password then OTP | No session before OTP | OTP challenge returned | PASS |
| TC-07 | Incorrect OTP | 401 Unauthorized | 401 Unauthorized | PASS |
| TC-08 | OTP resend cooldown | 429 Too Many Requests | Request rate limited | PASS |
| TC-09 | OTP resend and replacement | New challenge issued | New challenge issued | PASS |
| TC-10 | Superseded OTP | 401 Unauthorized | 401 Unauthorized | PASS |
| TC-11 | Correct OTP | 200 OK | 200 OK | PASS |
| TC-12 | Reused OTP | 401 Unauthorized | 401 Unauthorized | PASS |
| TC-13 | Concurrent OTP verification | One success only | [401, 200] | PASS |
| TC-14 | Expired OTP | 401 Unauthorized | 401 Unauthorized | PASS |
| TC-15 | Current user and profile identity | Correct IDs | Correct identity returned | PASS |
| TC-16 | Dual-role permissions | Both roles allowed | Both roles allowed | PASS |
| TC-17 | Single-role restrictions | 403 Forbidden | 403 Forbidden | PASS |
| TC-18 | Admin registration | 400 Bad Request | Registration rejected | PASS |
| TC-19 | Unauthorized role escalation | 400 Bad Request | Update rejected | PASS |
| TC-20 | Refresh session | 200 OK | 200 OK | PASS |
| TC-21 | Concurrent refresh rotation | One success only | [200, 401] | PASS |
| TC-22 | Logout | 204 No Content | Logout successful | PASS |
| TC-23 | Refresh after logout | 401 Unauthorized | 401 Unauthorized | PASS |
| TC-24 | Workspace switching | Successful | Successful | PASS |
| TC-25 | Browser session restoration | Successful | Successful | PASS |
| TC-26 | Profile update | Successful | Bio updated | PASS |
| TC-27 | Unauthorized admin workspace | Access denied | Access denied | PASS |

## Database Verification

The dual-role test account returned:

- Account ID: 59
- Profile ID: 60
- Email: cs121dual@example.test
- Roles: client, freelancer
- Bio: Test the website!
- Email verified: true

This confirms that the application can correctly handle
different account and profile IDs while preserving the
same user identity across both workspaces.

## Concurrent Request Evidence

Concurrent OTP verification:

[401, 200]

Concurrent refresh token rotation:

[200, 401]

Refresh token reuse after logout:

401

The concurrent tests demonstrate that only one request
successfully consumes the same token in each tested pair.

## Security Findings and Limitations

- Public admin registration was rejected.
- Unauthorized role modification was rejected.
- Single-role accounts could not access APIs reserved
  for the other marketplace role.
- Reused and expired OTPs were rejected.
- The tested refresh token could not be reused
  after logout.
- Previously issued JWT access tokens may remain valid
  until expiration. Immediate JWT revocation is not
  implemented by the current logout behavior.

## Final Results

- Test cases: 27
- Passed: 27
- Failed: 0

## Conclusion

The tested two-step authentication, OTP verification,
refresh token rotation, logout, profile identity,
and multi-role access scenarios behaved as expected.

The existing JWT expiration limitation remains documented.