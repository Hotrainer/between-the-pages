import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

function supabaseConnectSources(): string[] {
  const url = URL.parse(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) {
    return ["https://*.supabase.co", "wss://*.supabase.co"];
  }

  const origin = url.origin;
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return [origin, url.origin];
}

export function proxy(request: NextRequest) {
  const nonce = randomBytes(16).toString("base64");
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${supabaseConnectSources().join(" ")}`,
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(process.env.NODE_ENV === "production" ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  // Next reads the request policy to nonce its scripts. The browser enforces the response policy.
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static/|_next/image$).*)"],
};
