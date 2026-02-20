import { NextRequest, NextResponse } from "next/server";
import { lucia } from "@saas-app/db/lucia";
import { db, users, plans, subscriptions, emailVerificationTokens } from "@saas-app/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import { emailQueue } from "@saas-app/queue";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Minimum 8 characters"),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    return NextResponse.json(
      { errors: { email: "has already been taken" } },
      { status: 422 }
    );
  }

  const passwordDigest = await bcrypt.hash(password, 12);
  const result = await db.insert(users).values({ email, passwordDigest });
  const userId = Number(
    (result[0] as unknown as { insertId: string }).insertId
  );

  // Assign free plan
  const [freePlan] = await db
    .select({ id: plans.id })
    .from(plans)
    .where(eq(plans.name, "Free"))
    .limit(1);

  if (freePlan) {
    await db.insert(subscriptions).values({
      userId,
      planId: freePlan.id,
      status: "active",
    });
  }

  // Create email verification token
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
  await db.insert(emailVerificationTokens).values({ token, userId, expiresAt });

  // Queue verification email
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  await emailQueue.add("send", {
    to: email,
    template: "verify-email",
    data: { verifyUrl: `${appUrl}/api/auth/verify-email?token=${token}` },
  });

  // Queue welcome email
  await emailQueue.add("send", {
    to: email,
    template: "welcome",
    data: { email },
  });

  const session = await lucia.createSession(userId, {});
  const res = NextResponse.json({ ok: true }, { status: 201 });
  res.cookies.set(lucia.createSessionCookie(session.id));
  return res;
}
