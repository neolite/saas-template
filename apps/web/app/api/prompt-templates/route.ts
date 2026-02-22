import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, promptTemplates } from "@saas-app/db";
import { eq } from "drizzle-orm";
import { extractVariableNames } from "@saas-app/ai";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1).max(255),
  systemPrompt: z.string().min(1),
  userPrompt: z.string().min(1),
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

  const templates = await db
    .select()
    .from(promptTemplates)
    .where(eq(promptTemplates.userId, user.id))
    .orderBy(promptTemplates.createdAt);

  return NextResponse.json(templates);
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

  const variables = extractVariableNames(parsed.data.userPrompt);

  const [created] = await db
    .insert(promptTemplates)
    .values({
      name: parsed.data.name,
      systemPrompt: parsed.data.systemPrompt,
      userPrompt: parsed.data.userPrompt,
      variables,
      userId: user.id,
    })
    .returning();

  return NextResponse.json(created, { status: 201 });
}
