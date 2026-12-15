import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/security-headers";
import { SESSION_COOKIE_NAMES } from "./src/server/identity/user-cookie";

// Proxy PostHog through /ingest, to the region in NEXT_PUBLIC_POSTHOG_HOST: us.i.posthog.com or eu.i.posthog.com
const posthogApiHost = new URL(process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com").hostname;
const posthogAssetHost = posthogApiHost.replace(".i.posthog.com", "-assets.i.posthog.com");

const nextConfig: NextConfig = {
  // The native libSQL module (local development database) and the static ffmpeg binary must be loaded from
  // node_modules at runtime, not bundled. The hosted-database client (@libsql/client/web) is plain JavaScript.
  serverExternalPackages: ["@libsql/client", "libsql", "ffmpeg-static"],
  // Files that are read at runtime without being imported, so the build's file tracing cannot see them. On Vercel only
  // traced files are shipped with a function: the SQL migrations (read by the start-up check that the hosted database is
  // migrated) and the ffmpeg binary used by the speech activity guard (only the two routes that process an attempt run it).
  outputFileTracingIncludes: {
    "/**": ["./src/server/db/migrations/**/*"],
    "/api/speaking/attempts": ["./node_modules/ffmpeg-static/ffmpeg"],
    "/api/speaking/attempts/\\[attemptId\\]/process": ["./node_modules/ffmpeg-static/ffmpeg"],
  },
  // The home page `/` is static, served from the CDN next to the visitor (src/app/(home)/page.tsx). What used to need the
  // server there is decided here, at the CDN, before the page: a signed-in browser (a login cookie, either name: see
  // SESSION_COOKIE_NAMES in src/server/identity/user-cookie.ts) goes to the dashboard; the demo never does.
  async redirects() {
    return SESSION_COOKIE_NAMES.map((key) => ({
      source: "/",
      has: [{ type: "cookie" as const, key }],
      missing: [{ type: "query" as const, key: "mock", value: "1" }],
      destination: "/dashboard",
      permanent: false,
    }));
  },
  async rewrites() {
    return {
      // The two home-page variants that need the address are server-rendered (src/app/(entry)/landing/page.tsx).
      beforeFiles: [
        { source: "/", has: [{ type: "query", key: "mock", value: "1" }], destination: "/landing" },
        { source: "/", has: [{ type: "query", key: "deleted", value: "1" }], destination: "/landing" },
      ],
      afterFiles: [
      { source: "/ingest/static/:path*", destination: `https://${posthogAssetHost}/static/:path*` },
      { source: "/ingest/array/:path*", destination: `https://${posthogAssetHost}/array/:path*` },
      { source: "/ingest/:path*", destination: `https://${posthogApiHost}/:path*` },
      ],
      fallback: [],
    };
  },
  // inlineCss back on (15 Dec). It was turned off on 14 Dec (#124) because the stylesheet sat in each page three times
  // (42 KB gzip HTML), but measured on real Android phones the separate stylesheet was slower: first paint median went
  // from 1.9 s to 2.8 s on the home page and got worse on every page (186 loads after vs 309 before). One more blocking
  // request costs more on Uzbek mobile networks than the extra HTML bytes. Kept until we can inline it only once.
  experimental: { inlineCss: true },
  // Required to support PostHog's trailing-slash API requests
  skipTrailingSlashRedirect: true,
  async headers() {
    return [{ source: "/:path*", headers: buildSecurityHeaders() }];
  },
};

export default nextConfig;
