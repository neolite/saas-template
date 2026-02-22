import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { stripe, stripeConfigured } from "@/lib/stripe";
import { billingEnabled } from "@/lib/billing";
import { db, users, plans } from "@saas-app/db";
import { eq } from "drizzle-orm";
import { z } from "zod";

const schema = z.object({ planId: z.number() });

export async function POST(request: NextRequest) {
  if (!billingEnabled) {
    return NextResponse.json(
      { error: "Billing is disabled for this deployment" },
      { status: 503 }
    );
  }

  if (!stripeConfigured) {
    return NextResponse.json(
      { error: "Stripe is not configured on server" },
      { status: 503 }
    );
  }

  let user: { id: number; email: string };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const [plan] = await db
    .select()
    .from(plans)
    .where(eq(plans.id, parsed.data.planId))
    .limit(1);

  if (!plan || !plan.stripePriceId) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }
  if (plan.stripePriceId.includes("placeholder")) {
    return NextResponse.json(
      { error: "Stripe plan price is not configured" },
      { status: 503 }
    );
  }

  // Get or create Stripe customer
  const [dbUser] = await db
    .select({ stripeCustomerId: users.stripeCustomerId })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  try {
    let customerId = dbUser?.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({ email: user.email });
      customerId = customer.id;
      await db
        .update(users)
        .set({ stripeCustomerId: customerId })
        .where(eq(users.id, user.id));
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: plan.stripePriceId, quantity: 1 }],
      success_url: `${appUrl}/billing?success=true`,
      cancel_url: `${appUrl}/billing?canceled=true`,
      metadata: { userId: String(user.id), planId: String(plan.id) },
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout failed";
    return NextResponse.json(
      { error: message.slice(0, 300) },
      { status: 500 }
    );
  }
}
