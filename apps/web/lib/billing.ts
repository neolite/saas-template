import { stripeConfigured } from "@/lib/stripe";

function parseBooleanEnv(value: string | undefined): boolean | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return null;
}

const billingEnabledFromEnv = parseBooleanEnv(process.env.BILLING_ENABLED);

// If BILLING_ENABLED is not provided, billing is enabled only when Stripe is configured.
export const billingEnabled =
  billingEnabledFromEnv === null ? stripeConfigured : billingEnabledFromEnv;
