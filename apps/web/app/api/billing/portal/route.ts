import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { stripe, stripeConfigured } from "@/lib/stripe";
import { billingEnabled } from "@/lib/billing";
import { db, users } from "@saas-app/db";
import { eq } from "drizzle-orm";

export async function POST() {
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

  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const [dbUser] = await db
    .select({ stripeCustomerId: users.stripeCustomerId })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (!dbUser?.stripeCustomerId) {
    return NextResponse.json(
      { error: "No billing account found" },
      { status: 400 }
    );
  }

  try {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

    const session = await stripe.billingPortal.sessions.create({
      customer: dbUser.stripeCustomerId,
      return_url: `${appUrl}/billing`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Portal failed";
    return NextResponse.json(
      { error: message.slice(0, 300) },
      { status: 500 }
    );
  }
}
