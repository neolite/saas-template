import { NextResponse } from "next/server";
import { db, plans } from "@saas-app/db";
import { billingEnabled } from "@/lib/billing";

export async function GET() {
  if (!billingEnabled) {
    return NextResponse.json({ enabled: false, plans: [] });
  }

  const allPlans = await db.select().from(plans).orderBy(plans.price);
  return NextResponse.json({ enabled: true, plans: allPlans });
}
