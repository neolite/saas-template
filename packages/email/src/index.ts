export { resend, EMAIL_FROM } from "./client";
export { WelcomeEmail } from "./templates/welcome";
export { VerifyEmail } from "./templates/verify-email";
export { ResetPasswordEmail } from "./templates/reset-password";
export { SubscriptionConfirmationEmail } from "./templates/subscription-confirmation";
export {
  EMAIL_TEMPLATE_DEFINITIONS,
  getEmailTemplateDefinitions,
  validateEmailTemplateData,
} from "./templates/registry";
export type { EmailTemplateId, EmailTemplateDefinition } from "./templates/registry";
