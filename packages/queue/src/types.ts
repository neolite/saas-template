export interface ItemProcessingJobData {
  jobId: number;
  jobTaskId: number;
  itemId: number;
  userId: number;
  retryAttempt?: number;
}

export interface EmailJobData {
  jobId?: number;
  jobTaskId?: number;
  to: string;
  template:
    | "welcome"
    | "verify-email"
    | "reset-password"
    | "subscription-confirmation"
    | "ai-generated";
  data: Record<string, unknown>;
  // Fields for ai-generated emails
  subject?: string;
  htmlBody?: string;
  draftId?: number;
}

export interface ContentGenerationJobData {
  jobId: number;
  jobTaskId: number;
  userId: number;
  leadId: number;
  promptTemplateId: number;
  aiProviderId: number;
  model: string;
  temperature: number;
  maxTokens: number;
  campaignId: number;
  autoSend: boolean;
  retryAttempt?: number;
}
