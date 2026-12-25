export async function requestOpenRouter(prompt: string): Promise<unknown> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseUrl = process.env.OPENROUTER_BASE_URL;
  const model = process.env.OPENROUTER_MODEL;

  if (!apiKey || !baseUrl || !model) {
    throw new Error("OpenRouter configuration is missing.");
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",

    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "CollabSpace",
    },

    body: JSON.stringify({
      model: model,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.2,
    }),

    signal: AbortSignal.timeout(90000),
  });

  if (!response.ok) {
    throw new Error(`OpenRouter request failed (${response.status}).`);
  }

  return await response.json();
}
