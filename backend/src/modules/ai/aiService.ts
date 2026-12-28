import { requestOpenRouter } from "../../config/openRouter.js";
import { openRouterResponseSchema } from "../../dto/aiValidation.js";

// GET AI TEXT RESPONSE
export async function generateAIResponse(prompt: string): Promise<string> {
  const response = await requestOpenRouter(prompt);

  const validated = openRouterResponseSchema.safeParse(response);

  if (!validated.success) {
    throw new Error("Invalid response from OpenRouter.");
  }

  const choice = validated.data.choices[0];

  if (!choice || choice.finish_reason === "length") {
    throw new Error("Incomplete AI response.");
  }

  return choice.message.content;
}

// GET AI JSON RESPONSE
export async function generateAIJson(prompt: string): Promise<unknown> {
  const response = await generateAIResponse(
    prompt + "\nReturn only valid JSON without additional text.",
  );

  const cleanedResponse = response
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    return JSON.parse(cleanedResponse);
  } catch {
    throw new Error("AI returned invalid JSON.");
  }
}
