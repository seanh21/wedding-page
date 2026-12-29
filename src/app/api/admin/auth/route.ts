import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createSessionToken,
  getSessionCookieOptions,
  isAdminAuthenticated,
  isAuthRequired,
  verifyPassword,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const authRequired = isAuthRequired();
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json({ authRequired, authenticated });
}

export async function POST(req: NextRequest) {
  if (!isAuthRequired()) {
    return NextResponse.json({ authRequired: false, authenticated: true });
  }

  const body = (await req.json()) as { password?: string };
  if (!body.password || !verifyPassword(body.password)) {
    return NextResponse.json(
      { error: "Incorrect admin password." },
      { status: 401 }
    );
  }

  const token = createSessionToken();
  const res = NextResponse.json({ authRequired: true, authenticated: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, token, getSessionCookieOptions());
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(ADMIN_SESSION_COOKIE, "", {
    ...getSessionCookieOptions(),
    maxAge: 0,
  });
  return res;
}
