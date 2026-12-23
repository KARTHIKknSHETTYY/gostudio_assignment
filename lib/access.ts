import { timingSafeEqual } from "node:crypto";

export function protect(request: Request): Response | undefined {
  const username = process.env.REVIEWER_LOGIN_ID;
  const password = process.env.REVIEWER_PASSWORD;
  if (!username || !password || username.includes(":")) {
    return new Response("Reviewer access is not configured.", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const expected = Buffer.from(`${username}:${password}`, "utf8");
  const credentials = /^Basic ([\w+/=]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (credentials) {
    const supplied = Buffer.from(credentials, "base64");
    if (expected.length === supplied.length && timingSafeEqual(expected, supplied)) return;
  }
  return new Response("Sign in with your reviewer credentials.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Imagine Studio", charset="UTF-8"', "Cache-Control": "no-store" },
  });
}
