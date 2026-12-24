"use client";

import { useLayoutEffect, useRef } from "react";

/** Where the current tab's pill last stood (this browser tab only), so on the next page it slides from there. */
let last: { x: number; y: number } | null = null;

/** The grey pill behind the current tab: after a tap it stretches over from the tab the student left and settles. */
export function NavPill() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    if (box.width === 0) return;
    const from = last;
    last = { x: box.x, y: box.y };
    if (!from || typeof el.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dx = from.x - box.x;
    const dy = from.y - box.y;
    if (dx === 0 && dy === 0) return;
    const wide = Math.abs(dx) > Math.abs(dy);
    el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: `translate(${dx * 0.35}px, ${dy * 0.35}px) scale(${wide ? "1.4, 0.92" : "0.92, 1.4"})`, offset: 0.45 },
        { transform: "none" },
      ],
      { duration: 300, easing: "ease-out" },
    );
  }, []);
  return <span ref={ref} aria-hidden="true" className="absolute inset-0 rounded-full bg-selected" />;
}
