import { createHmac, timingSafeEqual } from "node:crypto";

export const sessionCookie = "imagine_reviewer";
export const sessionLifetime = 8 * 60 * 60;

function equal(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function configuration() {
  const username = process.env.REVIEWER_LOGIN_ID?.trim();
  const password = process.env.REVIEWER_PASSWORD;
  const secret = process.env.REVIEWER_SESSION_SECRET?.trim() || process.env.FAL_KEY?.trim();
  return username && password && secret ? { username, password, secret } : undefined;
}

function signature(config: NonNullable<ReturnType<typeof configuration>>, expires: number) {
  return createHmac("sha256", config.secret)
    .update(JSON.stringify(["imagine-studio-reviewer-v1", config.username, config.password, expires]))
    .digest("base64url");
}

export function createReviewerSession(username: string, password: string) {
  const config = configuration();
  if (!config || !equal(username.trim(), config.username) || !equal(password, config.password)) return;
  const expires = Math.floor(Date.now() / 1000) + sessionLifetime;
  return `${expires}.${signature(config, expires)}`;
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin") ?? "";
  return URL.canParse(origin) && new URL(origin).host === request.headers.get("host")
    && request.headers.get("sec-fetch-site") !== "cross-site";
}

export function protect(request: Request): Response | undefined {
  const config = configuration();
  if (!config) return Response.json({ message: "Reviewer access is not configured." }, { status: 503 });
  const cookie = request.headers.get("cookie")?.match(/(?:^|;\s*)imagine_reviewer=(\d+)\.([\w-]{43})(?:;|$)/);
  if (cookie) {
    const expires = Number(cookie[1]);
    if (expires > Date.now() / 1000 && equal(cookie[2], signature(config, expires))) return;
  }
  return Response.json({ message: "Sign in to Imagine Studio and try again." }, {
    status: 401, headers: { "Cache-Control": "no-store" },
  });
}
