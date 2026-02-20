import {
  mysqlTable,
  int,
  varchar,
  text,
  boolean,
  timestamp,
  json,
  index,
  unique,
  decimal,
} from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";

// ── Accounts (Users) ─────────────────────────────────────────────────────────
export type UserRole = "user" | "admin";

export const users = mysqlTable("accounts", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordDigest: text("password").notNull(),
  role: varchar("role", { length: 20 }).$type<UserRole>().notNull().default("user"),
  stripeCustomerId: varchar("stripe_customer_id", { length: 255 }),
  emailVerifiedAt: timestamp("email_verified_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ── Lucia Sessions ───────────────────────────────────────────────────────────
export const sessions = mysqlTable("sessions", {
  id: varchar("id", { length: 255 }).primaryKey(),
  userId: int("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
});

// ── Email Verification Tokens ────────────────────────────────────────────────
export const emailVerificationTokens = mysqlTable("email_verification_tokens", {
  id: int("id").autoincrement().primaryKey(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  userId: int("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ── Password Reset Tokens ────────────────────────────────────────────────────
export const passwordResetTokens = mysqlTable("password_reset_tokens", {
  id: int("id").autoincrement().primaryKey(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  userId: int("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ── Plans ────────────────────────────────────────────────────────────────────
export const plans = mysqlTable("plans", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  stripePriceId: varchar("stripe_price_id", { length: 255 }),
  price: decimal("price", { precision: 10, scale: 2 }).notNull().default("0"),
  itemLimit: int("item_limit").notNull().default(5),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ── Subscriptions ────────────────────────────────────────────────────────────
export type SubscriptionStatus = "active" | "canceled" | "past_due" | "trialing";

export const subscriptions = mysqlTable(
  "subscriptions",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: int("plan_id")
      .notNull()
      .references(() => plans.id),
    stripeSubscriptionId: varchar("stripe_subscription_id", { length: 255 }),
    status: varchar("status", { length: 20 })
      .$type<SubscriptionStatus>()
      .notNull()
      .default("active"),
    currentPeriodEnd: timestamp("current_period_end"),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    idxSubscriptionsUser: index("idx_subscriptions_user").on(t.userId),
    uniqStripeSubId: unique("uniq_stripe_sub_id").on(t.stripeSubscriptionId),
  })
);

// ── Items (Generic Domain Entity) ────────────────────────────────────────────
export const items = mysqlTable(
  "items",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    metadata: json("metadata").$type<Record<string, unknown>>().default({}),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({ idxItemsUser: index("idx_items_user").on(t.userId) })
);

// ── Jobs ─────────────────────────────────────────────────────────────────────
export type JobStatus = "pending" | "running" | "cancelled" | "completed" | "failed";
export type JobType = "item_processing" | "email_send";

export const jobs = mysqlTable(
  "jobs",
  {
    id: int("id").autoincrement().primaryKey(),
    jobType: varchar("job_type", { length: 50 }).$type<JobType>().notNull(),
    status: varchar("status", { length: 20 })
      .$type<JobStatus>()
      .notNull()
      .default("pending"),
    startedAt: timestamp("started_at"),
    finishedAt: timestamp("finished_at"),
    userId: int("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({ idxJobsUserStatus: index("idx_jobs_user_status").on(t.userId, t.status) })
);

// ── Job Tasks ────────────────────────────────────────────────────────────────
export type JobTaskStatus = "pending" | "in_progress" | "completed" | "failed" | "cancelled";

export const jobTasks = mysqlTable(
  "job_tasks",
  {
    id: int("id").autoincrement().primaryKey(),
    status: varchar("status", { length: 20 })
      .$type<JobTaskStatus>()
      .notNull()
      .default("pending"),
    input: json("input").$type<Record<string, unknown>>().default({}),
    output: json("output").$type<Record<string, unknown>>(),
    jobId: int("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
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
