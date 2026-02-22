import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getEmailTemplateDefinitions } from "@saas-app/email/src/templates/registry";

export async function GET() {
  try {
    await requireAuth();
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  return NextResponse.json({ templates: getEmailTemplateDefinitions() });
}
