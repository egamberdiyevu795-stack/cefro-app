"use client";

import { useEffect, useRef, useState } from "react";
import { PillAction } from "@/components/ds";

/**
 * The 17-second silent film of the app's own screens (Umid, 29 Dec). Nothing of it is downloaded before the visitor is near it,
 * and it plays only while on screen. With "reduce motion" or data saving on, it waits for a tap. Anyone can stop it.
 * Styles inline on purpose: the stylesheet goes out inside every page more than once, and Home is at its size limit.
 */
export function LandingVideo({ label }: { label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false);
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video || !("IntersectionObserver" in window)) return;
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
    stopped.current = saving || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const soon = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "400px" });
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) video.pause();
        else if (!stopped.current) video.play().catch(() => undefined); // a phone in low-power mode refuses: the button stays
      },
      { threshold: 0.4 },
    );
    soon.observe(video);
    seen.observe(video);
    return () => {
      soon.disconnect();
      seen.disconnect();
    };
  }, []);
  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    stopped.current = !video.paused;
    if (video.paused) video.play().catch(() => undefined);
    else video.pause();
  };
  return (
    <div style={{ maxWidth: 640, margin: "48px auto 0", textAlign: "center" }}>
      <video
        ref={ref}
        width={720}
        height={720}
        style={{ width: "100%", height: "auto", borderRadius: 32, background: "#fff" }}
        aria-label={label}
        src="/video/ilova.mp4"
        poster={near ? "/video/ilova.webp" : undefined}
        preload="none"
        muted
        loop
        playsInline
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <PillAction variant="light" size="sm" className="mt-3" onClick={toggle}>
        {playing ? "To’xtatish" : "Ko’rish"}
      </PillAction>
    </div>
  );
}
