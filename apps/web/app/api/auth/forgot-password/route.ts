import { NextRequest, NextResponse } from "next/server";
import { db, users, passwordResetTokens } from "@saas-app/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { z } from "zod";
import { emailQueue } from "@saas-app/queue";

const schema = z.object({ email: z.string().email() });

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  const { email } = parsed.data;

  // Always return success to prevent email enumeration
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (user) {
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1h
    await db.insert(passwordResetTokens).values({
      token,
      userId: user.id,
      expiresAt,
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    await emailQueue.add("send", {
      to: email,
      template: "reset-password",
      data: { resetUrl: `${appUrl}/reset-password?token=${token}` },
    });
  }

  return NextResponse.json({ ok: true });
}
