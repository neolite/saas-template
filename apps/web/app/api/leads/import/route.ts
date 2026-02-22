import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, leads } from "@saas-app/db";
import { z } from "zod";

const leadSchema = z.object({
  firstName: z.string().max(255).optional(),
  lastName: z.string().max(255).optional(),
  email: z.string().email().max(255),
  company: z.string().max(255).optional(),
  title: z.string().max(255).optional(),
  source: z.enum(["manual", "apollo", "csv"]).optional().default("csv"),
  tags: z.array(z.string()).optional().default([]),
  score: z.number().int().optional(),
  enrichmentData: z.record(z.unknown()).optional().default({}),
});

const importSchema = z.object({
  leads: z.array(leadSchema).min(1).max(1000),
});

export async function POST(request: NextRequest) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const parsed = importSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const rows = parsed.data.leads.map((lead) => ({ ...lead, userId: user.id }));

  const created = await db.insert(leads).values(rows).returning();

  return NextResponse.json(
    { imported: created.length },
    { status: 201 }
  );
}
