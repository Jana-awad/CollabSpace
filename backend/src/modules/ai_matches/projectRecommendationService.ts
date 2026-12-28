import { generateProjectMatches } from "./projectMatchingService.js";

import {
  getMatchingProfile,
  getEligibleProjects,
  saveProjectRecommendations,
  getSavedProjectRecommendations,
} from "./projectRecommendationRepository.js";

// ==============================
// 1. GENERATE RECOMMENDATIONS
// ==============================

export async function generateProjectRecommendations(
  profileId: number,
  accountId: number,
) {
  // Retrieve the freelancer's actual profile and skills.
  const profile = await getMatchingProfile(
    profileId,
    accountId,
  );

  // Retrieve projects that the freelancer can discover.
  const projects = await getEligibleProjects(profileId);

  // Use the AI matching logic implemented in CS-64.
  const matches = await generateProjectMatches(
    profile,
    projects,
  );

  // Save validated recommendations in the database.
  await saveProjectRecommendations(
    profileId,
    accountId,
    matches,
  );

  // Return the saved recommendations with project details.
  return await getSavedProjectRecommendations(profileId);
}

// ==============================
// 2. RETRIEVE RECOMMENDATIONS
// ==============================

export async function listProjectRecommendations(
  profileId: number,
  accountId: number,
) {
  // Confirm that the user currently has freelancer access.
  await getMatchingProfile(profileId, accountId);

  // Retrieve existing recommendations without calling AI again.
  return await getSavedProjectRecommendations(profileId);
}