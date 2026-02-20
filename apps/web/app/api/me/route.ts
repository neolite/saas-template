import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db, subscriptions, plans } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
import { SUBSCRIPTION_STATUS } from "@saas-app/shared";

export async function GET() {
  const { user } = await getSession();
  if (!user) {
    return NextResponse.json({ user: null });
  }

  const [sub] = await db
    .select({
      planName: plans.name,
      status: subscriptions.status,
      itemLimit: plans.itemLimit,
    })
    .from(subscriptions)
    .innerJoin(plans, eq(subscriptions.planId, plans.id))
    .where(
      and(
        eq(subscriptions.userId, user.id),
        eq(subscriptions.status, SUBSCRIPTION_STATUS.ACTIVE)
      )
    )
    .limit(1);

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      emailVerifiedAt: user.emailVerifiedAt,
    },
    subscription: sub ?? null,
  });
}
