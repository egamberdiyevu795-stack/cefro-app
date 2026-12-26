import type { Metadata } from "next";
import "./globals.css";
import { NavProgress } from "@/components/NavProgress";
import { Suspense } from "react";
import { NavTrail } from "@/features/shell/NavTrail";
import { SiteFooter } from "@/components/SiteFooter";
import { AttributionCapture } from "@/features/growth/AttributionCapture";

/*
 * Fonts are served from this app, never fetched at build time: Inter from public/fonts (@font-face in globals.css,
 * see docs/design-system.md), monospace from the platform. A blip in Google's font fetch failed the production build
 * twice, and a build must not depend on a third party being up.
 */

export const metadata: Metadata = {
  title: { default: "CEFRO — CEFR speaking mashqi", template: "%s · CEFRO" },
  description: "CEFR speaking topshiriqlarini mashq qiling va har bir urinishga aniq, foydali fikr oling.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uz" className="h-full antialiased">
      <head>
        {/* The weight the first screen is mostly set in: fetched with the page, not after the stylesheet parses. */}
        <link rel="preload" href="/fonts/inter-latin-400.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {/* Headings (the largest text, usually the page's Largest Contentful Paint) are set in 500: fetched early too. */}
        <link rel="preload" href="/fonts/inter-latin-500.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <NavProgress />
        <Suspense fallback={null}>
          <NavTrail />
        </Suspense>
        <AttributionCapture />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
