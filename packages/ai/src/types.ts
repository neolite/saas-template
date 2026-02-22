export interface GenerationInput {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  maxTokens: number;
}

export interface GenerationOutput {
  subject: string;
  body: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
  };
  latencyMs: number;
}

export interface ChatCompletionResponse {
  id: string;
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export class AiAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiAuthError";
  }
}

export class AiRateLimitError extends Error {
  public retryAfterMs: number | null;
  constructor(message: string, retryAfterMs: number | null = null) {
    super(message);
    this.name = "AiRateLimitError";
    this.retryAfterMs = retryAfterMs;
  }
}

export class AiGenerationError extends Error {
  public statusCode: number | null;
  constructor(message: string, statusCode: number | null = null) {
    super(message);
    this.name = "AiGenerationError";
    this.statusCode = statusCode;
  }
}
