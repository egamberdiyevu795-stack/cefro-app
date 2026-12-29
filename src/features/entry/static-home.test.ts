import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/identity/current-user", () => ({ isSignedIn: async () => false }));

import StaticHome from "@/app/(home)/page";
import HomeVariantPage from "@/app/(entry)/landing/page";
import nextConfig from "../../../next.config";
import { SESSION_COOKIE_NAMES } from "@/server/identity/user-cookie";
import { HOME } from "./content";

const variant = async (query: Record<string, string>) =>
  renderToStaticMarkup((await HomeVariantPage({ params: Promise.resolve({}), searchParams: Promise.resolve(query) } as never)) as React.ReactElement);

describe("the static home page `/` (served from the CDN, no server work)", () => {
  it("is the same page as the server-rendered one with no query", async () => {
    const markup = renderToStaticMarkup(StaticHome());
    expect(markup.replace(/<[^>]+>/g, "")).toContain(HOME.heading);
    expect(markup).toContain('href="/fonts/schibsted-grotesk-latin-700.woff2"'); // the heading font is preloaded
    expect(markup).toContain(await variant({}));
    expect(markup).not.toContain(HOME.demo);
  });

  it("a signed-in browser is sent to the dashboard before the page (either login cookie), never in the demo", async () => {
    const redirects = await nextConfig.redirects!();
    for (const key of SESSION_COOKIE_NAMES) {
      expect(redirects).toContainEqual(
        expect.objectContaining({ source: "/", destination: "/dashboard", permanent: false, has: [{ type: "cookie", key }], missing: [{ type: "query", key: "mock", value: "1" }] }),
      );
    }
  });

  it("?mock=1 and ?deleted=1 go to the server-rendered variant", async () => {
    const rewrites = (await nextConfig.rewrites!()) as { beforeFiles: { source: string; destination: string; has?: { key: string }[] }[] };
    const keys = rewrites.beforeFiles.filter((r) => r.source === "/" && r.destination === "/landing").map((r) => r.has?.[0]?.key);
    expect(keys.sort()).toEqual(["deleted", "mock"]);
  });
});
