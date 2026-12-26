// This file allows us to test the logic without making real AI requests every time.

import assert from "node:assert/strict";

import {
  generateProjectMatches,
  type FreelancerMatchingProfile,
  type ProjectMatchingCandidate,
} from "./modules/ai_matches/projectMatchingService.js";

// Sample freelancer profile for testing.
const profile: FreelancerMatchingProfile = {
  id: 60,
  professional_title: "Frontend Developer",
  bio: "I build websites using React and TypeScript.",
  years_of_experience: 2,
  skills: [
    {
      name: "React",
      proficiency_level: "advanced",
    },
    {
      name: "TypeScript",
      proficiency_level: "intermediate",
    },
  ],
};

const futureDeadline = new Date(
  Date.now() + 86400000,
).toISOString();

const expiredDeadline = new Date(
  Date.now() - 86400000,
).toISOString();

// Sample projects for testing eligibility.
const projects: ProjectMatchingCandidate[] = [
  {
    id: 1,
    client_id: 80,
    title: "React Dashboard",
    description: "Build a frontend dashboard.",
    category: "Web Development",
    status: "open",
    application_deadline: futureDeadline,
    skills: ["React", "TypeScript"],
  },
  {
    id: 2,
    client_id: 81,
    title: "Python Application",
    description: "Create a Python application.",
    category: "Software Development",
    status: "open",
    application_deadline: futureDeadline,
    skills: ["Python"],
  },
  {
    id: 3,
    client_id: 60,
    title: "Own Project",
    description: "Owned by the freelancer.",
    category: "Web Development",
    status: "open",
    application_deadline: futureDeadline,
    skills: ["React"],
  },
  {
    id: 4,
    client_id: 82,
    title: "Expired Project",
    description: "Application deadline has passed.",
    category: "Web Development",
    status: "open",
    application_deadline: expiredDeadline,
    skills: ["React"],
  },
  {
    id: 5,
    client_id: 83,
    title: "Closed Project",
    description: "Applications are closed.",
    category: "Web Development",
    status: "applications_closed",
    application_deadline: futureDeadline,
    skills: ["React"],
  },
];

// Simulated valid AI response.
const validResponse = {
  matches: [
    {
      project_id: 2,
      match_score: 30,
      explanation: "Python is not listed in the profile.",
    },
    {
      project_id: 1,
      match_score: 92,
      explanation: "Strong React and TypeScript skills.",
    },
  ],
};

async function runTests() {
  // Test 1: Eligibility and score sorting.
  const matches = await generateProjectMatches(
    profile,
    projects,
    async (prompt) => {
      assert.ok(prompt.includes("React Dashboard"));
      assert.ok(prompt.includes("Python Application"));

      assert.ok(!prompt.includes("Own Project"));
      assert.ok(!prompt.includes("Expired Project"));
      assert.ok(!prompt.includes("Closed Project"));

      return validResponse;
    },
  );

  assert.deepEqual(
    matches.map((match) => match.project_id),
    [1, 2],
  );

  console.log("PASS: Eligibility and score sorting");

  // Test 2: Reject invalid scores.
  await assert.rejects(
    () =>
      generateProjectMatches(profile, projects, async () => ({
        matches: [
          {
            project_id: 1,
            match_score: 120,
            explanation: "Invalid score.",
          },
        ],
      })),
    { code: "INVALID_AI_RESPONSE" },
  );

  console.log("PASS: Invalid score rejected");

  // Test 3: Reject an ineligible project returned by AI.
  await assert.rejects(
    () =>
      generateProjectMatches(profile, projects, async () => ({
        matches: [
          validResponse.matches[0],
          {
            project_id: 3,
            match_score: 90,
            explanation: "Ineligible project.",
          },
        ],
      })),
    { code: "INVALID_AI_MATCHES" },
  );

  console.log("PASS: Ineligible AI project rejected");

  // Test 4: Handle an empty project list.
  const empty = await generateProjectMatches(
    profile,
    [],
    async () => {
      throw new Error("AI should not be called.");
    },
  );

  assert.deepEqual(empty, []);

  console.log("PASS: Empty project list");

  // Test 5: Handle AI provider failure.
  await assert.rejects(
    () =>
      generateProjectMatches(profile, projects, async () => {
        throw new Error("Provider unavailable.");
      }),
    { code: "AI_UNAVAILABLE" },
  );

  console.log("PASS: AI provider failure handled");


    // CS-66: Test the minimum and maximum valid scores.
  const boundaryMatches = await generateProjectMatches(
    profile,
    projects,
    async () => ({
      matches: [
        {
          ...validResponse.matches[0],
          match_score: 0,
        },
        {
          ...validResponse.matches[1],
          match_score: 100,
        },
      ],
    }),
  );

  assert.deepEqual(
    boundaryMatches.map((match) => match.match_score),
    [100, 0],
  );

  console.log("PASS: Scores 0 and 100 accepted");

  // Reject scores outside the allowed range or incorrect types.
  for (const invalidScore of [-1, 101, "95", null]) {
    await assert.rejects(
      () =>
        generateProjectMatches(
          profile,
          projects,
          async () => ({
            matches: [
              {
                ...validResponse.matches[0],
                match_score: invalidScore,
              },
              validResponse.matches[1],
            ],
          }),
        ),
      { code: "INVALID_AI_RESPONSE" },
    );
  }

  console.log("PASS: Invalid score boundaries and types rejected");

  // Reject blank explanations.
  await assert.rejects(
    () =>
      generateProjectMatches(profile, projects, async () => ({
        matches: [
          {
            ...validResponse.matches[0],
            explanation: "   ",
          },
          validResponse.matches[1],
        ],
      })),
    { code: "INVALID_AI_RESPONSE" },
  );

  console.log("PASS: Empty explanation rejected");

  // Reject duplicate project IDs.
  await assert.rejects(
    () =>
      generateProjectMatches(profile, projects, async () => ({
        matches: [
          validResponse.matches[0],
          validResponse.matches[0],
        ],
      })),
    { code: "INVALID_AI_MATCHES" },
  );

  console.log("PASS: Duplicate project IDs rejected");

  // Reject AI responses that omit eligible projects.
  await assert.rejects(
    () =>
      generateProjectMatches(profile, projects, async () => ({
        matches: [validResponse.matches[0]],
      })),
    { code: "INVALID_AI_MATCHES" },
  );

  console.log("PASS: Missing project rejected");

  // Reject an incorrect AI response structure.
  await assert.rejects(
    () =>
      generateProjectMatches(profile, projects, async () => ({
        recommendations: [],
      })),
    { code: "INVALID_AI_RESPONSE" },
  );

  console.log("PASS: Invalid AI response structure rejected");

  // Simulate a failure while parsing invalid AI JSON.
  await assert.rejects(
    () =>
      generateProjectMatches(profile, projects, async () => {
        throw new SyntaxError("Invalid JSON");
      }),
    { code: "AI_UNAVAILABLE" },
  );

  console.log("PASS: Malformed AI JSON failure handled");

  // Reject invalid freelancer profile IDs.
  await assert.rejects(
    () =>
      generateProjectMatches(
        { ...profile, id: 0 },
        projects,
        async () => validResponse,
      ),
    { code: "INVALID_PROFILE_ID" },
  );

  console.log("PASS: Invalid profile ID rejected");

  // Test when every supplied project is ineligible.
  const noEligibleMatches = await generateProjectMatches(
    profile,
    projects.slice(2),
    async () => {
      throw new Error("AI should not be called.");
    },
  );

  assert.deepEqual(noEligibleMatches, []);

  console.log("PASS: No AI request for ineligible projects");


  console.log("All project matching tests passed.");
}

await runTests();

// Optional test using the real OpenRouter service.
if (process.argv.includes("--live")) {
  await import("./config/env.js");

  const matches = await generateProjectMatches(
    profile,
    projects,
  );

  console.log("Real AI recommendations:", matches);
}