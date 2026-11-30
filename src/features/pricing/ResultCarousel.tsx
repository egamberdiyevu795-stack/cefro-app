"use client";

import { useRef, useState } from "react";
import { cx } from "@/components/ds";

type Slide = { readonly src: string; readonly alt: string };

/** Natural size of every file in public/paywall/ (720 × 1158), so the frame is reserved before the image loads. */
const WIDTH = 720;
const HEIGHT = 1158;

/**
 * The paywall's example result: a horizontal swipe carousel (scroll-snap, no autoplay) with grey dots on phones; on
 * 1024 px and up all slides sit side by side and the dots are hidden. Images load lazily.
 */
export function ResultCarousel({ slides, caption, dotLabel }: { slides: readonly Slide[]; caption: string; dotLabel: (n: number) => string }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const onScroll = () => {
    const el = track.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    const step = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
    const index = Math.round(el.scrollLeft / step);
    setActive(Math.max(0, Math.min(slides.length - 1, index)));
  };

  const goTo = (index: number) => {
    const el = track.current;
    const slide = el?.children[index] as HTMLElement | undefined;
    if (!el || !slide) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: slide.offsetLeft - el.offsetLeft, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="mt-3" data-testid="result-carousel" aria-roledescription="carousel">
      <div
        ref={track}
        onScroll={onScroll}
        className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-1 pb-1 [scrollbar-width:none] lg:grid lg:grid-cols-3 lg:overflow-visible [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, i) => (
          <figure
            key={slide.src}
            aria-roledescription="slide"
            aria-label={`${i + 1} / ${slides.length}`}
            className="m-0 w-5/6 shrink-0 snap-center lg:w-auto"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.src}
              alt={slide.alt}
              width={WIDTH}
              height={HEIGHT}
              loading="lazy"
              decoding="async"
              draggable={false}
              className="block h-auto w-full rounded-tile bg-well ring-1 ring-line"
            />
          </figure>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-center gap-1 lg:hidden" data-testid="result-dots">
        {slides.map((slide, i) => (
          <button
            key={slide.src}
            type="button"
            onClick={() => goTo(i)}
            aria-label={dotLabel(i + 1)}
            aria-current={i === active ? "true" : undefined}
            className="flex size-6 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span aria-hidden="true" className={cx("h-2 rounded-full transition-[width,background-color]", i === active ? "w-4 bg-fg-muted" : "w-2 bg-fg-subtle/40")} />
          </button>
        ))}
      </div>

      <p className="mt-2 text-caption text-fg-muted">{caption}</p>
    </div>
  );
}
