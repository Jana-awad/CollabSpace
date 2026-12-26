
# CS-66 - Project Matching QA

## Objective

Test AI project recommendations to ensure that freelancers receive
relevant project matches, only eligible projects are returned,
recommendations are saved correctly, and normal project discovery
continues working when the AI provider is unavailable.

## Testing Environment

- Backend: Node.js and TypeScript
- Frontend: React and TypeScript
- Database: PostgreSQL using Docker
- API testing: Postman
- AI provider: OpenRouter
- Test data: CollabSpace seed data
- Email testing: Mailpit

## 1. Automated Tests

Test file: backend/src/testProjectMatching.ts

| Test | Result |
|---|---|
| Project eligibility and score sorting | Passed |
| Invalid score rejected | Passed |
| Ineligible AI project rejected | Passed |
| Empty project list | Passed |
| AI provider failure handled | Passed |
| Scores 0 and 100 accepted | Passed |
| Invalid score boundaries and types rejected | Passed |
| Empty explanation rejected | Passed |
| Duplicate project IDs rejected | Passed |
| Missing project rejected | Passed |
| Invalid AI response structure rejected | Passed |
| Malformed AI JSON failure handled | Passed |
| Invalid profile ID rejected | Passed |
| No AI request for ineligible projects | Passed |

All 14 automated test groups passed.

## 2. Real AI Recommendation Testing

Recommendations were generated using two seeded freelancer profiles:

- Lina: Full Stack Development
- Amira: Digital Marketing

The web development project received a high match score for Lina.
The digital marketing project received a high match score for Amira.

Projects unrelated to a freelancer's skills received low or zero
scores.

This demonstrates personalization based on freelancer profiles.

Exact scores may vary between AI generations.

## 3. Project Eligibility Testing

- Own projects were excluded from the owner's recommendations.
- Another freelancer could receive the same project while eligible.
- The expired test project was not returned.
- Closed projects were excluded.
- A temporary stale recommendation was stored in the database.
- The saved recommendations API excluded that stale recommendation.

Result: Passed.

## 4. Recommendation Persistence

- Generated recommendations were saved in the ai_matches table.
- Saved recommendations could be retrieved.
- Regeneration returned updated recommendation records.
- Closed projects were filtered from saved results.

Result: Passed.

## 5. Authorization Testing

The following API checks were performed in Postman:

| Scenario | Expected HTTP status |
|---|---|
| Unauthenticated recommendation request | 401 |
| Client retrieving freelancer recommendations | 403 |
| Client generating freelancer recommendations | 403 |
| Authorized freelancer retrieving recommendations | 200 |

## 6. AI Provider Failure and Fallback

The OpenRouter model was temporarily disabled locally to simulate
AI provider failure.

The following scenarios were tested:

- Generating recommendations when AI is unavailable.
- Retrieving existing recommendations.
- Browsing normal projects without AI.

Expected behavior:

- AI generation returns HTTP 503.
- Saved recommendations remain available.
- Normal project discovery remains available.

The original OpenRouter configuration was restored after testing.

## 7. Frontend Testing

The frontend was updated to the latest dev version before UI testing.

The following functionality was tested:

- Displaying AI project recommendations.
- Displaying match scores and explanations.
- Opening recommended project details.
- Handling AI generation failure.
- Keeping previously saved recommendations available.
- Continuing normal project discovery.

Zero match scores are supported by the current implementation.

## 8. Known AI Quality Issue

During live AI testing, some explanations included inaccurate
descriptions of project requirements.

For example, the bilingual museum visitor guide recommendation
mentioned tutoring, although tutoring was not a required skill.

An earlier generation also associated some explanations with
unrelated project skills.

The response structure and score validation worked correctly,
but the factual accuracy of AI-generated explanations needs
further improvement.

Recommendation: Review the AI prompt and explanation validation
in a separate follow-up task.

## 9. Test Data Cleanup

The following temporary QA projects were removed:

- CS66 QA - Own open project (ID 17)
- CS66 QA - Expired open project (ID 16)

The temporary AI recommendation was also confirmed to be removed.

Original seed projects were preserved.

## 10. Final Verification

- Backend TypeScript check: Passed.
- Frontend TypeScript check: Passed.
- Automated project matching tests: 14/14 passed.
- Temporary QA data cleanup: Completed.

## Conclusion

Automated validation, project eligibility, persistence, and
authorization testing were completed.

AI failure and frontend fallback scenarios were also exercised.

AI explanation accuracy remains a known quality issue
requiring further improvement.
