import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/security-headers";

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
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: `https://${posthogAssetHost}/static/:path*` },
      { source: "/ingest/array/:path*", destination: `https://${posthogAssetHost}/array/:path*` },
      { source: "/ingest/:path*", destination: `https://${posthogApiHost}/:path*` },
    ];
  },
  // Required to support PostHog's trailing-slash API requests
  skipTrailingSlashRedirect: true,
  async headers() {
    return [{ source: "/:path*", headers: buildSecurityHeaders() }];
  },
};

export default nextConfig;
