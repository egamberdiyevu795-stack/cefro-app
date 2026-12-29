import { HomeView } from "@/features/entry/HomeView";

/**
 * The signed-out home page, `/`: the page most visitors open first (links shared in Telegram, on phones on mobile data).
 * It is static: built once, served from the CDN next to the visitor, with no server or database work, so it paints as
 * soon as the HTML arrives. What needs a server is done before the page, at the CDN (next.config.ts):
 * - a signed-in visitor (a login cookie) is redirected to the dashboard;
 * - `/?mock=1` and `/?deleted=1` are rewritten to src/app/(entry)/landing/page.tsx, the server-rendered variants.
 * The proxy (src/proxy.ts) does not run for `/` (it only gives a visitor an anonymous id, which this page does not use).
 */
export default function HomePage() {
  return (
    <>
      {/* The heading is the largest text of the first screen: its font is fetched with the page. */}
      <link rel="preload" href="/fonts/schibsted-grotesk-latin-700.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      <a
        href="#main"
        className="sr-only font-ui text-body text-fg focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-full focus:bg-card focus:px-4 focus:py-2 focus:shadow-card"
      >
        Asosiy qismga o’tish
      </a>
      <HomeView mock={false} deleted={false} />
    </>
  );
}
