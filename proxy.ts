import { NextResponse } from "next/server";
import { protect } from "./lib/access";

export function proxy(request: Request) {
  const denied = protect(request);
  if (!denied) return NextResponse.next();
  if (new URL(request.url).pathname === "/" && denied.status === 401) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  return denied;
}

export const config = { matcher: ["/", "/api/agent"] };
