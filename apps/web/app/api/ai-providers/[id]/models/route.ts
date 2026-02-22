import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, aiProviders } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
import { decryptApiKey, listModels } from "@saas-app/ai";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const { id: idParam } = await params;
  const id = parseInt(idParam);
  if (isNaN(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const [provider] = await db
    .select({
      id: aiProviders.id,
      baseUrl: aiProviders.baseUrl,
      apiKey: aiProviders.apiKey,
    })
    .from(aiProviders)
    .where(and(eq(aiProviders.id, id), eq(aiProviders.userId, user.id)))
    .limit(1);

  if (!provider) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const apiKey = decryptApiKey(provider.apiKey);
    const models = await listModels(provider.baseUrl, apiKey);
    return NextResponse.json({ models });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch models from provider" },
      { status: 502 }
    );
  }
}
