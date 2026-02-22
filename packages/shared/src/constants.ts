export const JOB_STATUS = {
  PENDING: "pending",
  RUNNING: "running",
  CANCELLED: "cancelled",
  COMPLETED: "completed",
  FAILED: "failed",
} as const;

export const JOB_TASK_STATUS = {
  PENDING: "pending",
  IN_PROGRESS: "in_progress",
  COMPLETED: "completed",
  FAILED: "failed",
  CANCELLED: "cancelled",
} as const;

export const JOB_TYPE = {
  ITEM_PROCESSING: "item_processing",
  EMAIL_SEND: "email_send",
  CONTENT_GENERATION: "content_generation",
} as const;

export const DRAFT_STATUS = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  SENT: "sent",
  FAILED: "failed",
} as const;

export const CAMPAIGN_STATUS = {
  DRAFT: "draft",
  ACTIVE: "active",
  PAUSED: "paused",
  COMPLETED: "completed",
} as const;

export const LEAD_SOURCE = {
  MANUAL: "manual",
  APOLLO: "apollo",
  CSV: "csv",
} as const;

export const SUBSCRIPTION_STATUS = {
  ACTIVE: "active",
  CANCELED: "canceled",
  PAST_DUE: "past_due",
  TRIALING: "trialing",
} as const;

export const USER_ROLE = {
  USER: "user",
  ADMIN: "admin",
} as const;

export const PLAN_LIMITS = {
  FREE: 5,
  PRO: 50,
  ENTERPRISE: -1, // unlimited
} as const;
