# CS-57 - Proposal Testing Report

## General Information

- Project: CollabSpace
- Task: CS-57
- Tester: Wael Abdul Hadi
- Date: December 22, 2026
- Branch: CS-57-proposal-qa
- Testing method: Manual API and database testing

## Testing Environment

- Backend: Node.js, Express and TypeScript
- Database: PostgreSQL 17
- Database environment: Docker
- API testing tool: Postman
- Backend URL: http://localhost:5001/api

## Objective

Verify that proposal submission, withdrawal,
validation, authentication and ownership
restrictions work correctly.

## Test Results

| ID    | Test Case                              | Expected Result    | Status |
| ----- | -------------------------------------- | ------------------ | ------ |
| TC-01 | Unauthenticated submission             | Request rejected   | PASS   |
| TC-02 | Duplicate application                  | Request rejected   | PASS   |
| TC-03 | Invalid proposed price                 | Validation error   | PASS   |
| TC-04 | Invalid estimated duration             | Validation error   | PASS   |
| TC-05 | Withdraw own pending proposal          | Proposal withdrawn | PASS   |
| TC-06 | Apply after deadline                   | 409 Conflict       | PASS   |
| TC-07 | Apply to own project                   | 403 Forbidden      | PASS   |
| TC-08 | Withdraw another freelancer's proposal | 403 Forbidden      | PASS   |
| TC-09 | Client accessing freelancer proposals  | 403 Forbidden      | PASS   |

## Database Verification

- Confirmed that unauthorized withdrawal did not
  change the proposal status.
- Confirmed that the protected proposal remained
  pending.
- Restored the original project application deadline.
- Restored the test client's original role.
- Revoked 11 active refresh tokens belonging to
  the test client account.

## Additional Security Finding

An existing access token continued to grant
freelancer access after the account role was
restored to client-only and its refresh tokens
were revoked.

After logging in again, the newly issued client
access token correctly returned 403 Forbidden.

Recommendation:
Review access-token expiration and invalidation
when account permissions change.

This finding requires coordination with the
authentication module owner.

## Final Results

- Functional tests executed: 9
- Functional tests passed: 9
- Functional tests failed: 0
- Functional test pass rate: 100%
- Additional security findings: 1

## Conclusion

All nine functional test cases passed.

Proposal submission, validation, withdrawal
and ownership restrictions behaved as expected
in the tested scenarios.

The access-token invalidation finding remains
open for further investigation.
