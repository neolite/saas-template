import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { db, jobs, users } from "@saas-app/db";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Forbidden", { status: 403 });
  }

  const allJobs = await db
    .select({
      id: jobs.id,
      jobType: jobs.jobType,
      status: jobs.status,
      userEmail: users.email,
      startedAt: jobs.startedAt,
      finishedAt: jobs.finishedAt,
      createdAt: jobs.createdAt,
    })
    .from(jobs)
    .innerJoin(users, eq(jobs.userId, users.id))
    .orderBy(jobs.createdAt);

  return NextResponse.json(allJobs);
}
