import "server-only";

/**
 * Google answers most requests in 2-3 seconds, but now and then one hangs for 20 (measured 24 Dec). When the first has said
 * nothing after `afterMs`, the same request is sent once more and whichever answers first is used; the other is cancelled.
 * An error before that is an error: it is not hidden by a second try.
 */
export function hedged<T>(start: (signal: AbortSignal) => Promise<T>, afterMs: number, outer?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const tries: AbortController[] = [];
    let failed = 0;
    let settled = false;
    const finish = (winner: AbortController | null, act: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      outer?.removeEventListener("abort", cancel);
      for (const t of tries) if (t !== winner) t.abort();
      act();
    };
    const cancel = () => finish(null, () => reject(outer?.reason ?? new DOMException("Aborted", "AbortError")));
    const go = () => {
      const own = new AbortController();
      tries.push(own);
      start(own.signal).then(
        (value) => finish(own, () => resolve(value)),
        (error: unknown) => {
          if (++failed === tries.length) finish(null, () => reject(error));
        },
      );
    };
    const timer = setTimeout(go, afterMs);
    if (outer?.aborted) return cancel();
    outer?.addEventListener("abort", cancel, { once: true });
    go();
  });
}
