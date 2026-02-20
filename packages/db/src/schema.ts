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
export type JobType = "item_processing" | "email_send";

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

// ── Relations ────────────────────────────────────────────────────────────────
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  items: many(items),
  subscriptions: many(subscriptions),
  jobs: many(jobs),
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
