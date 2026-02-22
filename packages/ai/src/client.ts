import type {
  GenerationInput,
  GenerationOutput,
  ChatCompletionResponse,
} from "./types";
import { AiAuthError, AiRateLimitError, AiGenerationError } from "./types";

export async function generateEmailContent(
  input: GenerationInput
): Promise<GenerationOutput> {
  const { baseUrl, apiKey, model, systemPrompt, userPrompt, temperature, maxTokens } =
    input;

  const url = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const startMs = Date.now();

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature,
      max_tokens: maxTokens,
    }),
  });

  const latencyMs = Date.now() - startMs;

  if (response.status === 401 || response.status === 403) {
    throw new AiAuthError(
      `Authentication failed for ${baseUrl}: ${response.status} ${response.statusText}`
    );
  }

  if (response.status === 429) {
    const retryAfter = response.headers.get("retry-after");
    const retryMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : null;
    throw new AiRateLimitError(
      `Rate limit exceeded for ${baseUrl}`,
      retryMs && !isNaN(retryMs) ? retryMs : null
    );
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new AiGenerationError(
      `AI generation failed: ${response.status} ${response.statusText} — ${errorBody}`,
      response.status
    );
  }

  const data = (await response.json()) as ChatCompletionResponse;
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new AiGenerationError("Empty response from AI provider");
  }

  const parsed = parseEmailJson(content);

  return {
    subject: parsed.subject,
    body: parsed.body,
    usage: {
      promptTokens: data.usage?.prompt_tokens ?? 0,
      completionTokens: data.usage?.completion_tokens ?? 0,
    },
    latencyMs,
  };
}

function parseEmailJson(content: string): { subject: string; body: string } {
  // Strip markdown code fences if present
  const cleaned = content.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "");

  try {
    const parsed = JSON.parse(cleaned) as { subject?: string; body?: string };
    if (parsed.subject && parsed.body) {
      return { subject: parsed.subject, body: parsed.body };
    }
  } catch {
    // Fallback: use raw content as body, derive subject from first line
  }

  const lines = content.trim().split("\n");
  const subject = lines[0].slice(0, 100);
  return { subject, body: content };
}

export async function listModels(
  baseUrl: string,
  apiKey: string
): Promise<Array<{ id: string; name?: string }>> {
  const url = `${baseUrl.replace(/\/+$/, "")}/models`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new AiGenerationError(
      `Failed to list models: ${response.status} ${response.statusText}`,
      response.status
    );
  }

  const data = (await response.json()) as {
    data?: Array<{ id: string; name?: string }>;
  };

  return data.data ?? [];
}
