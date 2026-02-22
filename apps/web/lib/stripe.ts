import Stripe from "stripe";

const rawStripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim() ?? "";

export const stripeConfigured =
  rawStripeSecretKey.length > 0 && !rawStripeSecretKey.includes("placeholder");

const stripeSecretKey = stripeConfigured
  ? rawStripeSecretKey
  : "sk_test_build_placeholder";

export const stripe = new Stripe(stripeSecretKey, {
  apiVersion: "2025-02-24.acacia",
  typescript: true,
});
