# CS-72 - Deliverable Revision and Approval QA

## Objective

Verify deliverable submission, revision, resubmission,
approval, project completion and participant permissions.

## Related Subtasks

- CS-70: Deliverable submission and resubmission API
- CS-104: Deliverable review and completion API
- CS-71: Freelancer deliverable submission UI
- CS-105: Client deliverable review UI

## API Testing

| Test | Scenario | Expected HTTP | Result |
|---|---|---|---|
| 01 | Unauthenticated access | 401 | Pass |
| 02 | Empty deliverables list | 200 | Pass |
| 03 | Unauthorized participant | 403 | Pass |
| 04 | Completion without deliverables | 409 | Pass |
| 05 | Missing submission links | 400 | Pass |
| 06 | Invalid submission URL | 400 | Pass |
| 07 | Unauthorized freelancer submission | 403 | Pass |
| 08 | Client submission | 403 | Pass |
| 09 | Valid deliverable submission | 201 | Pass |
| 10 | Unauthorized client review | 403 | Pass |
| 11 | Freelancer approving own work | 403 | Pass |
| 12 | Revision without feedback | 400 | Pass |
| 13 | Resubmission before revision | 409 | Pass |
| 14 | Valid revision request | 200 | Pass |
| 15 | Unauthorized resubmission | 403 | Pass |
| 16 | Valid resubmission | 200 | Pass |
| 17 | Deliverable approval | 200 | Pass |
| 18 | Repeated approval | 409 | Pass |
| 19 | Second deliverable submission | 201 | Pass |
| 20 | Completion with unapproved work | 409 | Pass |
| 21 | Second deliverable approval | 200 | Pass |
| 22 | Unauthorized project completion | 403 | Pass |
| 23 | Successful project completion | 200 | Pass |
| 24 | Submission after completion | 409 | Pass |
| 25 | Completed project deliverables | 200 | Pass |

## UI Regression Testing

| Test | Scenario | Result |
|---|---|---|
| 01 | Completed client workspace | Pass |
| 02 | Completed freelancer workspace | Pass |
| 03 | Unauthorized client workspace access | Pass |
| 04 | Unauthorized freelancer workspace access | Pass |
| 05 | Existing active workspace regression | Pass |

## Completion Rules

- Only the project owner can complete the project.
- At least one deliverable must exist.
- All deliverables must belong to the hired freelancer.
- All deliverables must be approved before completion.
- Completed projects prevent further deliverable submissions.

## Known Limitation

The previously identified missing reviews endpoint is outside
the scope of CS-72 and will be addressed in the review-related
subtasks.

## Conclusion

All 25 API test scenarios and 5 UI regression tests passed.
No changes to the existing deliverable implementation were
required.