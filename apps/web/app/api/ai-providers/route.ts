import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, aiProviders } from "@saas-app/db";
import { eq } from "drizzle-orm";
import { encryptApiKey } from "@saas-app/ai";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1).max(255),
  baseUrl: z.string().url().max(500),
  apiKey: z.string().min(1),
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

  const providers = await db
    .select({
      id: aiProviders.id,
      name: aiProviders.name,
      baseUrl: aiProviders.baseUrl,
      createdAt: aiProviders.createdAt,
      updatedAt: aiProviders.updatedAt,
    })
    .from(aiProviders)
    .where(eq(aiProviders.userId, user.id))
    .orderBy(aiProviders.createdAt);

  return NextResponse.json(providers);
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

  const encryptedKey = encryptApiKey(parsed.data.apiKey);

  const [created] = await db
    .insert(aiProviders)
    .values({
      name: parsed.data.name,
      baseUrl: parsed.data.baseUrl,
      apiKey: encryptedKey,
      userId: user.id,
    })
    .returning({
      id: aiProviders.id,
      name: aiProviders.name,
      baseUrl: aiProviders.baseUrl,
      createdAt: aiProviders.createdAt,
      updatedAt: aiProviders.updatedAt,
    });

  return NextResponse.json(created, { status: 201 });
}
