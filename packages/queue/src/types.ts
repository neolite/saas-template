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
  template: "welcome" | "verify-email" | "reset-password" | "subscription-confirmation";
  data: Record<string, unknown>;
}
