export interface AiProvider {
  id: number;
  name: string;
  baseUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromptTemplate {
  id: number;
  name: string;
  systemPrompt: string;
  userPrompt: string;
  variables: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  id: number;
  firstName: string | null;
  lastName: string | null;
  email: string;
  company: string | null;
  title: string | null;
  source: "manual" | "apollo" | "csv";
  tags: string[];
  score: number | null;
  enrichmentData: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface Campaign {
  id: number;
  name: string;
  promptTemplateId: number;
  aiProviderId: number;
  model: string;
  temperature: string;
  maxTokens: number;
  autoSend: boolean;
  status: "draft" | "active" | "paused" | "completed";
  createdAt: string;
  updatedAt: string;
}

export interface EmailDraft {
  id: number;
  campaignId: number;
  leadId: number;
  subject: string | null;
  body: string | null;
  status: "pending" | "approved" | "rejected" | "sent" | "failed";
  generationMeta: {
    model: string;
    promptTokens?: number;
    completionTokens?: number;
    latencyMs?: number;
  } | null;
  reviewedAt: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type DraftFilter = {
  status?: EmailDraft["status"];
  campaignId?: number;
};
