# CS-85 - Security and Deadline Race QA

## Objective

Verify authentication, role authorization, resource ownership,
deadline enforcement and sensitive information protection.

## API Testing

| Test | Scenario | Expected HTTP | Result |
|---|---|---|---|
| 01 | Missing access token | 401 | Pass |
| 02 | Invalid access token | 401 | Pass |
| 03 | Unauthorized admin access | 403 | Pass |
| 04 | Authenticated user information | 200 | Pass |
| 05 | Public freelancer profile information | 200 | Pass |
| 06 | Proposal submission before deadline | 201 | Pass |
| 07 | Unauthorized applicant access | 403 | Pass |
| 08 | Withdrawal of another user's proposal | 403 | Pass |
| 09 | Hiring before application deadline | 409 | Pass |
| 10 | Proposal delayed across deadline | 409 | Pass |
| 11 | Proposal submission after deadline | 409 | Pass |
| 12 | Automatic application closure | 200 | Pass |
| 13 | Expired access token | 401 | Pass |

## Database Verification

- Applications closed after the deadline.
- The original valid proposal was preserved.
- The late proposal was not inserted.

## Secret Exposure Checks

- The local .env file is ignored by Git.
- No tracked private environment files were found.
- No matching OpenRouter API key or private key patterns
  were found in the scanned tracked files.
- Tested profile responses did not expose password hashes
  or private authentication secrets.

## Previous Regression Evidence

- CS-117: Atomic token verification and refresh rotation.
- CS-121: Two-step verification and multi-role security.
- CS-66: Project matching eligibility.
- CS-72: Deliverable permissions and status validation.

## Conclusion

All 13 API scenarios passed.
No production code changes were required.