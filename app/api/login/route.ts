import { NextResponse } from "next/server";
import { createReviewerSession, sameOrigin, sessionCookie, sessionLifetime } from "../../../lib/access";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response("Open the Imagine Studio sign-in page.", { status: 403 });
  const form = await request.formData().catch(() => null);
  const username = form?.get("username");
  const password = form?.get("password");
  const session = typeof username === "string" && typeof password === "string"
    ? createReviewerSession(username, password) : undefined;
  const url = new URL(request.url);
  const response = new NextResponse(null, { status: 303, headers: {
    Location: session ? "/" : "/login?error=1", "Cache-Control": "no-store",
  } });
  if (session) {
    response.cookies.set(sessionCookie, session, {
      httpOnly: true, sameSite: "lax", secure: url.protocol === "https:" || process.env.VERCEL === "1",
      path: "/", maxAge: sessionLifetime,
    });
  }
  return response;
}
