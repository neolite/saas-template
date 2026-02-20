import { NextRequest, NextResponse } from "next/server";
import { db, users, emailVerificationTokens } from "@saas-app/db";
import { eq, and, gt } from "drizzle-orm";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  const [verifyToken] = await db
    .select()
    .from(emailVerificationTokens)
    .where(
      and(
        eq(emailVerificationTokens.token, token),
        gt(emailVerificationTokens.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!verifyToken) {
    return NextResponse.redirect(
      new URL("/login?error=invalid_token", request.url)
    );
  }

  await db
    .update(users)
    .set({ emailVerifiedAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, verifyToken.userId));

  await db
    .delete(emailVerificationTokens)
    .where(eq(emailVerificationTokens.id, verifyToken.id));

  return NextResponse.redirect(
    new URL("/login?verified=true", request.url)
  );
}
