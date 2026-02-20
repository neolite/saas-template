import { NextResponse } from "next/server";

export function parseIdParam(value: string): number {
  const id = parseInt(value, 10);
  if (isNaN(id) || id <= 0) {
    throw NextResponse.json({ error: "Invalid id parameter" }, { status: 400 });
  }
  return id;
}
