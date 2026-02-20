import { Worker, type Job } from "bullmq";
import { redisConnection, type EmailJobData } from "@saas-app/queue";
import {
  resend,
  EMAIL_FROM,
  WelcomeEmail,
  VerifyEmail,
  ResetPasswordEmail,
  SubscriptionConfirmationEmail,
} from "@saas-app/email";
import React from "react";

const TEMPLATE_MAP = {
  welcome: (data: Record<string, unknown>) =>
    React.createElement(WelcomeEmail, { email: data.email as string }),
  "verify-email": (data: Record<string, unknown>) =>
    React.createElement(VerifyEmail, { verifyUrl: data.verifyUrl as string }),
  "reset-password": (data: Record<string, unknown>) =>
    React.createElement(ResetPasswordEmail, { resetUrl: data.resetUrl as string }),
  "subscription-confirmation": (data: Record<string, unknown>) =>
    React.createElement(SubscriptionConfirmationEmail, {
      planName: data.planName as string,
      email: data.email as string,
    }),
} as const;

const SUBJECT_MAP: Record<EmailJobData["template"], string> = {
  welcome: "Welcome to SaaS App",
  "verify-email": "Verify your email address",
  "reset-password": "Reset your password",
  "subscription-confirmation": "Subscription confirmed",
};

export function createEmailWorker() {
  const worker = new Worker<EmailJobData>(
    "email",
    async (job: Job<EmailJobData>) => {
      const { to, template, data } = job.data;

      const renderTemplate = TEMPLATE_MAP[template];
      if (!renderTemplate) {
        throw new Error(`Unknown email template: ${template}`);
      }

      await resend.emails.send({
        from: EMAIL_FROM,
        to,
        subject: SUBJECT_MAP[template],
        react: renderTemplate(data),
      });

      console.log(`[EmailWorker] Sent ${template} to ${to}`);
    },
    { connection: redisConnection, concurrency: 3 }
  );

  worker.on("failed", (job, err) => {
    console.error(`[EmailWorker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}
