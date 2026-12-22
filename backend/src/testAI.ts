import "./config/env.js";
import { generateAIJson } from "./modules/ai/aiService.js";

async function testAI() {
  try {
    const result = await generateAIJson(`
      Evaluate a freelancer with React and TypeScript skills
      for a frontend development project requiring these skills.

      Return the result in this JSON format:

      {
        "match_score": 0,
        "explanation": "Your explanation"
      }

      The match score must be between 0 and 100.
    `);

    console.log("AI response:", result);
  } catch (error) {
    console.error("AI test failed:", error);
  }
}

testAI();
