import { NextResponse } from "next/server";
import { db, plans } from "@saas-app/db";

export async function GET() {
  const allPlans = await db.select().from(plans).orderBy(plans.price);
  return NextResponse.json(allPlans);
}
