import type { NextConfig } from "next";

// Derive the Supabase origin (REST + Auth over https, Realtime over wss) from the
// public env var so connect-src keeps working if the project changes. Falls back to
// the Supabase wildcard when the var is absent (e.g. a bare local build).
function supabaseConnectSources(): string[] {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  try {
    const origin = new URL(raw!).origin; // throws if raw is undefined/invalid
    return [origin, origin.replace(/^https:/, "wss:")];
  } catch {
    return ["https://*.supabase.co", "wss://*.supabase.co"];
  }
}

// Note: Next.js injects inline bootstrap scripts into statically prerendered HTML,
// so a nonce-less CSP must allow 'unsafe-inline' for script-src (a nonce-based CSP
// would require middleware and force every page to render dynamically). The CSP's
// value here is therefore mainly frame-ancestors / object-src / base-uri /
// form-action; the app itself has no XSS sinks. Upgrade to nonces later if desired.
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${supabaseConnectSources().join(" ")}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
