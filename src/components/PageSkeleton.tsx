/**
 * The instant placeholder while /profile loads on the server (`loading.tsx`). Not on /dashboard or /lessons: those are built
 * to work as plain HTML before scripts arrive on a slow connection (e2e: dashboard "slow connection"), and a streamed
 * placeholder would hide that HTML until React swaps it in. On mobile
 * data the server's answer can take a few seconds; without this the tap did nothing visible until then (owner, 12 Dec:
 * /dashboard 6.5 s, /profile 11.7 s in PostHog). Grey cards in the page's own colours, a gentle pulse only when the
 * student allows motion, and a screen-reader line. No text that could be read as content.
 */
export function PageSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="min-h-dvh bg-page font-ui text-fg md:p-6" data-testid="page-skeleton">
      <div role="status" aria-live="polite" className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-4 md:max-w-[1120px] md:pt-6">
        <span className="sr-only">Yuklanmoqda…</span>
        <span className="h-11 w-28 rounded-full bg-well motion-safe:animate-pulse" aria-hidden="true" />
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-card bg-card p-5 shadow-card sm:p-6" aria-hidden="true">
            <span className="h-4 w-1/3 rounded-full bg-well motion-safe:animate-pulse" />
            <span className="h-3 w-full rounded-full bg-well motion-safe:animate-pulse" />
            <span className="h-3 w-4/5 rounded-full bg-well motion-safe:animate-pulse" />
            {i === 0 && <span className="mt-2 h-11 w-full rounded-full bg-well motion-safe:animate-pulse" />}
          </div>
        ))}
      </div>
    </div>
  );
}
