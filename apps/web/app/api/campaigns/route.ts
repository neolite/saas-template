import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, campaigns } from "@saas-app/db";
import { eq } from "drizzle-orm";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1).max(255),
  promptTemplateId: z.number().int().positive(),
  aiProviderId: z.number().int().positive(),
  model: z.string().min(1).max(255),
  temperature: z.number().min(0).max(2).optional().default(0.7),
  maxTokens: z.number().int().min(1).max(8192).optional().default(1024),
  autoSend: z.boolean().optional().default(false),
  status: z.enum(["draft", "active", "paused", "completed"]).optional().default("draft"),
});

export async function GET() {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const userCampaigns = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.userId, user.id))
    .orderBy(campaigns.createdAt);

  return NextResponse.json(userCampaigns);
}

export async function POST(request: NextRequest) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(campaigns)
    .values({
      ...parsed.data,
      temperature: String(parsed.data.temperature),
      userId: user.id,
    })
    .returning();

  return NextResponse.json(created, { status: 201 });
}
