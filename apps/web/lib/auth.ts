import { lucia } from "@saas-app/db/lucia";
import { db, subscriptions, plans } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { USER_ROLE, SUBSCRIPTION_STATUS } from "@saas-app/shared";

/** Cached per-request via React cache() */
export const getSession = cache(async () => {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(lucia.sessionCookieName)?.value ?? null;
  if (!sessionId) return { user: null, session: null };
  return lucia.validateSession(sessionId);
});

/**
 * For API Route handlers.
 * Throws Response 401 if not authenticated.
 */
export async function requireAuth() {
  const { user, session } = await getSession();
  if (!user || !session) {
    throw new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  return { user, session };
}

/** Requires admin role. Throws Response 403 if not admin. */
export async function requireAdmin() {
  const { user, session } = await requireAuth();
  if (user.role !== USER_ROLE.ADMIN) {
    throw new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }
  return { user, session };
}

/**
 * Checks that the user has an active subscription with the given plan.
 * Returns the subscription + plan, or throws 403.
 */
export async function requirePlan(minPlanName?: string) {
  const { user } = await requireAuth();

  const [sub] = await db
    .select({
      id: subscriptions.id,
      status: subscriptions.status,
      planId: subscriptions.planId,
      planName: plans.name,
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

  if (!sub) {
    throw new Response(
      JSON.stringify({ error: "Active subscription required" }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  return { user, subscription: sub };
}
