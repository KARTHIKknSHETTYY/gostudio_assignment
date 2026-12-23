import { NextResponse } from "next/server";
import { protect } from "./lib/access";

export function proxy(request: Request) {
  return protect(request) ?? NextResponse.next();
}

export const config = { matcher: ["/", "/api/:path*"] };
