import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { billingEnabled } from "@/lib/billing";
import { db, users, subscriptions, plans } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
import { emailQueue } from "@saas-app/queue";
import type Stripe from "stripe";

export async function POST(request: NextRequest) {
  if (!billingEnabled) {
    return NextResponse.json({ received: true, billing: "disabled" });
  }

  const body = await request.text();
  const sig = request.headers.get("stripe-signature");

  if (!sig) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Webhook verification failed: ${message}` },
      { status: 400 }
    );
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = parseInt(session.metadata?.userId ?? "0");
      const planId = parseInt(session.metadata?.planId ?? "0");
      const stripeSubscriptionId = session.subscription as string;

      if (userId && planId && stripeSubscriptionId) {
        // Deactivate existing subscriptions
        await db
          .update(subscriptions)
          .set({ status: "canceled", updatedAt: new Date() })
          .where(eq(subscriptions.userId, userId));

        // Create new subscription
        const stripeSub = await stripe.subscriptions.retrieve(stripeSubscriptionId);
        await db.insert(subscriptions).values({
          userId,
          planId,
          stripeSubscriptionId,
          status: "active",
          currentPeriodEnd: new Date(stripeSub.current_period_end * 1000),
        });

        // Send confirmation email
        const [user] = await db
          .select({ email: users.email })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);

        const [plan] = await db
          .select({ name: plans.name })
          .from(plans)
          .where(eq(plans.id, planId))
          .limit(1);

        if (user && plan) {
          await emailQueue.add("send", {
            to: user.email,
            template: "subscription-confirmation",
            data: { planName: plan.name, email: user.email },
          });
        }
      }
      break;
    }

    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      await db
        .update(subscriptions)
        .set({
          status: sub.status === "active" ? "active" : sub.status === "past_due" ? "past_due" : "canceled",
          currentPeriodEnd: new Date(sub.current_period_end * 1000),
          cancelAtPeriodEnd: sub.cancel_at_period_end,
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.stripeSubscriptionId, sub.id));
      break;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      await db
        .update(subscriptions)
        .set({ status: "canceled", updatedAt: new Date() })
        .where(eq(subscriptions.stripeSubscriptionId, sub.id));
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      const subId = invoice.subscription as string | null;
      if (subId) {
        await db
          .update(subscriptions)
          .set({ status: "past_due", updatedAt: new Date() })
          .where(eq(subscriptions.stripeSubscriptionId, subId));
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
