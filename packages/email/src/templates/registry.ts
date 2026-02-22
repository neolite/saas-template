export type EmailTemplateId =
  | "welcome"
  | "verify-email"
  | "reset-password"
  | "subscription-confirmation";

export interface EmailTemplateField {
  key: string;
  label: string;
  type: "text" | "email" | "url";
  required?: boolean;
  placeholder?: string;
}

export interface EmailTemplateDefinition {
  id: EmailTemplateId;
  label: string;
  description: string;
  subject: string;
  fields: EmailTemplateField[];
}

export const EMAIL_TEMPLATE_DEFINITIONS: Readonly<Record<EmailTemplateId, EmailTemplateDefinition>> =
  {
    welcome: {
      id: "welcome",
      label: "Welcome",
      description: "Welcome message for newly registered users.",
      subject: "Welcome to SaaS App",
      fields: [
        {
          key: "email",
          label: "Recipient Email (for greeting)",
          type: "email",
          required: true,
          placeholder: "user@example.com",
        },
      ],
    },
    "verify-email": {
      id: "verify-email",
      label: "Verify Email",
      description: "Ask user to verify account via link.",
      subject: "Verify your email address",
      fields: [
        {
          key: "verifyUrl",
          label: "Verification URL",
          type: "url",
          required: true,
          placeholder: "https://example.com/api/auth/verify-email?token=...",
        },
      ],
    },
    "reset-password": {
      id: "reset-password",
      label: "Reset Password",
      description: "Password reset link email.",
      subject: "Reset your password",
      fields: [
        {
          key: "resetUrl",
          label: "Reset URL",
          type: "url",
          required: true,
          placeholder: "https://example.com/reset-password?token=...",
        },
      ],
    },
    "subscription-confirmation": {
      id: "subscription-confirmation",
      label: "Subscription Confirmation",
      description: "Confirms plan activation for user.",
      subject: "Subscription confirmed",
      fields: [
        {
          key: "planName",
          label: "Plan Name",
          type: "text",
          required: true,
          placeholder: "Pro",
        },
        {
          key: "email",
          label: "Recipient Email (for greeting)",
          type: "email",
          required: true,
          placeholder: "user@example.com",
        },
      ],
    },
  } as const;

export function getEmailTemplateDefinitions(): EmailTemplateDefinition[] {
  return Object.values(EMAIL_TEMPLATE_DEFINITIONS);
}

function isValidFieldValue(field: EmailTemplateField, value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;

  if (field.type === "email") {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  }
  if (field.type === "url") {
    try {
      // eslint-disable-next-line no-new
      new URL(trimmed);
      return true;
    } catch {
      return false;
    }
  }
  return true;
}

export function validateEmailTemplateData(
  templateId: string,
  data: Record<string, unknown>
): { ok: true } | { ok: false; error: string } {
  const definition = EMAIL_TEMPLATE_DEFINITIONS[templateId as EmailTemplateId];
  if (!definition) {
    return { ok: false, error: "Unknown template" };
  }

  for (const field of definition.fields) {
    if (!field.required) continue;
    const value = data[field.key];
    if (!isValidFieldValue(field, value)) {
      return { ok: false, error: `Invalid value for field: ${field.label}` };
    }
  }

  return { ok: true };
}
