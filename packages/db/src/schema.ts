import {
  pgTable,
  serial,
  varchar,
  text,
  boolean,
  timestamp,
  jsonb,
  index,
  unique,
  numeric,
  integer,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ── Accounts (Users) ─────────────────────────────────────────────────────────
export type UserRole = "user" | "admin";

export const users = pgTable("accounts", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordDigest: text("password").notNull(),
  role: varchar("role", { length: 20 }).$type<UserRole>().notNull().default("user"),
  stripeCustomerId: varchar("stripe_customer_id", { length: 255 }),
  emailVerifiedAt: timestamp("email_verified_at", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
});

// ── Lucia Sessions ───────────────────────────────────────────────────────────
export const sessions = pgTable("sessions", {
  id: varchar("id", { length: 255 }).primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
});

// ── Email Verification Tokens ────────────────────────────────────────────────
export const emailVerificationTokens = pgTable("email_verification_tokens", {
  id: serial("id").primaryKey(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

// ── Password Reset Tokens ────────────────────────────────────────────────────
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

// ── Plans ────────────────────────────────────────────────────────────────────
export const plans = pgTable("plans", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  stripePriceId: varchar("stripe_price_id", { length: 255 }),
  price: numeric("price", { precision: 10, scale: 2 }).notNull().default("0"),
  itemLimit: integer("item_limit").notNull().default(5),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

// ── Subscriptions ────────────────────────────────────────────────────────────
export type SubscriptionStatus = "active" | "canceled" | "past_due" | "trialing";

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: integer("plan_id")
      .notNull()
      .references(() => plans.id),
    stripeSubscriptionId: varchar("stripe_subscription_id", { length: 255 }),
    status: varchar("status", { length: 20 })
      .$type<SubscriptionStatus>()
      .notNull()
      .default("active"),
    currentPeriodEnd: timestamp("current_period_end", { mode: "date" }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => ({
    idxSubscriptionsUser: index("idx_subscriptions_user").on(t.userId),
    uniqStripeSubId: unique("uniq_stripe_sub_id").on(t.stripeSubscriptionId),
  })
);

// ── Items (Generic Domain Entity) ────────────────────────────────────────────
export const items = pgTable(
  "items",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => ({ idxItemsUser: index("idx_items_user").on(t.userId) })
);

// ── Jobs ─────────────────────────────────────────────────────────────────────
export type JobStatus = "pending" | "running" | "cancelled" | "completed" | "failed";
export type JobType = "item_processing" | "email_send" | "content_generation";

export const jobs = pgTable(
  "jobs",
  {
    id: serial("id").primaryKey(),
    jobType: varchar("job_type", { length: 50 }).$type<JobType>().notNull(),
    status: varchar("status", { length: 20 })
      .$type<JobStatus>()
      .notNull()
      .default("pending"),
    startedAt: timestamp("started_at", { mode: "date" }),
    finishedAt: timestamp("finished_at", { mode: "date" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => ({ idxJobsUserStatus: index("idx_jobs_user_status").on(t.userId, t.status) })
);

// ── Job Tasks ────────────────────────────────────────────────────────────────
export type JobTaskStatus = "pending" | "in_progress" | "completed" | "failed" | "cancelled";

export const jobTasks = pgTable(
  "job_tasks",
  {
    id: serial("id").primaryKey(),
    status: varchar("status", { length: 20 })
      .$type<JobTaskStatus>()
      .notNull()
      .default("pending"),
    input: jsonb("input").$type<Record<string, unknown>>().default({}),
    output: jsonb("output").$type<Record<string, unknown>>(),
    jobId: integer("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => ({ idxJobTasksJob: index("idx_job_tasks_job").on(t.jobId, t.status) })
);

// ── AI Providers (OpenAI-compatible endpoints) ──────────────────────────
export const aiProviders = pgTable(
  "ai_providers",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    baseUrl: varchar("base_url", { length: 500 }).notNull(),
    apiKey: text("api_key").notNull(), // AES-256-GCM encrypted JSON
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => ({ idxAiProvidersUser: index("idx_ai_providers_user").on(t.userId) })
);

// ── Prompt Templates ────────────────────────────────────────────────────
export const promptTemplates = pgTable(
  "prompt_templates",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    systemPrompt: text("system_prompt").notNull(),
    userPrompt: text("user_prompt").notNull(), // supports {{firstName}}, {{company}}, etc.
    variables: jsonb("variables").$type<string[]>().notNull().default([]),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => ({ idxPromptTemplatesUser: index("idx_prompt_templates_user").on(t.userId) })
);

// ── Leads ────────────────────────────────────────────────────────────────
export type LeadSource = "manual" | "apollo" | "csv";

export const leads = pgTable(
  "leads",
  {
    id: serial("id").primaryKey(),
    firstName: varchar("first_name", { length: 255 }),
    lastName: varchar("last_name", { length: 255 }),
    email: varchar("email", { length: 255 }).notNull(),
    company: varchar("company", { length: 255 }),
    title: varchar("title", { length: 255 }),
    enrichmentData: jsonb("enrichment_data").$type<Record<string, unknown>>().default({}),
    source: varchar("source", { length: 20 }).$type<LeadSource>().notNull().default("manual"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    score: integer("score").default(0),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => ({
    idxLeadsUser: index("idx_leads_user").on(t.userId),
    idxLeadsEmail: index("idx_leads_email").on(t.email),
  })
);

// ── Campaigns ────────────────────────────────────────────────────────────
export type CampaignStatus = "draft" | "active" | "paused" | "completed";

export const campaigns = pgTable(
  "campaigns",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    promptTemplateId: integer("prompt_template_id")
      .notNull()
      .references(() => promptTemplates.id),
    aiProviderId: integer("ai_provider_id")
      .notNull()
      .references(() => aiProviders.id),
    model: varchar("model", { length: 255 }).notNull(),
    temperature: numeric("temperature", { precision: 3, scale: 2 }).notNull().default("0.7"),
    maxTokens: integer("max_tokens").notNull().default(1024),
    autoSend: boolean("auto_send").notNull().default(false),
    status: varchar("status", { length: 20 })
      .$type<CampaignStatus>()
      .notNull()
      .default("draft"),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => ({ idxCampaignsUser: index("idx_campaigns_user").on(t.userId) })
);

// ── Email Drafts (AI-generated, approval queue) ─────────────────────────
export type DraftStatus = "pending" | "approved" | "rejected" | "sent" | "failed";

export interface GenerationMeta {
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  latencyMs?: number;
}

export const emailDrafts = pgTable(
  "email_drafts",
  {
    id: serial("id").primaryKey(),
    campaignId: integer("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    leadId: integer("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    subject: varchar("subject", { length: 500 }),
    body: text("body"),
    status: varchar("status", { length: 20 })
      .$type<DraftStatus>()
      .notNull()
      .default("pending"),
    generationMeta: jsonb("generation_meta").$type<GenerationMeta>(),
    reviewedAt: timestamp("reviewed_at", { mode: "date" }),
    sentAt: timestamp("sent_at", { mode: "date" }),
    resendMessageId: varchar("resend_message_id", { length: 255 }),
    jobTaskId: integer("job_task_id").references(() => jobTasks.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => ({
    idxEmailDraftsCampaign: index("idx_email_drafts_campaign").on(t.campaignId),
    idxEmailDraftsUser: index("idx_email_drafts_user").on(t.userId),
    idxEmailDraftsStatus: index("idx_email_drafts_status").on(t.status),
  })
);

// ── Relations ────────────────────────────────────────────────────────────────
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  items: many(items),
  subscriptions: many(subscriptions),
  jobs: many(jobs),
  aiProviders: many(aiProviders),
  promptTemplates: many(promptTemplates),
  leads: many(leads),
  campaigns: many(campaigns),
  emailDrafts: many(emailDrafts),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  user: one(users, { fields: [subscriptions.userId], references: [users.id] }),
  plan: one(plans, { fields: [subscriptions.planId], references: [plans.id] }),
}));

export const plansRelations = relations(plans, ({ many }) => ({
  subscriptions: many(subscriptions),
}));

export const itemsRelations = relations(items, ({ one }) => ({
  user: one(users, { fields: [items.userId], references: [users.id] }),
}));

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  user: one(users, { fields: [jobs.userId], references: [users.id] }),
  tasks: many(jobTasks),
}));

export const jobTasksRelations = relations(jobTasks, ({ one }) => ({
  job: one(jobs, { fields: [jobTasks.jobId], references: [jobs.id] }),
}));

export const aiProvidersRelations = relations(aiProviders, ({ one, many }) => ({
  user: one(users, { fields: [aiProviders.userId], references: [users.id] }),
  campaigns: many(campaigns),
}));

export const promptTemplatesRelations = relations(promptTemplates, ({ one, many }) => ({
  user: one(users, { fields: [promptTemplates.userId], references: [users.id] }),
  campaigns: many(campaigns),
}));

export const leadsRelations = relations(leads, ({ one, many }) => ({
  user: one(users, { fields: [leads.userId], references: [users.id] }),
  emailDrafts: many(emailDrafts),
}));

export const campaignsRelations = relations(campaigns, ({ one, many }) => ({
  user: one(users, { fields: [campaigns.userId], references: [users.id] }),
  promptTemplate: one(promptTemplates, {
    fields: [campaigns.promptTemplateId],
    references: [promptTemplates.id],
  }),
  aiProvider: one(aiProviders, {
    fields: [campaigns.aiProviderId],
    references: [aiProviders.id],
  }),
  emailDrafts: many(emailDrafts),
}));

export const emailDraftsRelations = relations(emailDrafts, ({ one }) => ({
  campaign: one(campaigns, { fields: [emailDrafts.campaignId], references: [campaigns.id] }),
  lead: one(leads, { fields: [emailDrafts.leadId], references: [leads.id] }),
  user: one(users, { fields: [emailDrafts.userId], references: [users.id] }),
  jobTask: one(jobTasks, { fields: [emailDrafts.jobTaskId], references: [jobTasks.id] }),
}));
