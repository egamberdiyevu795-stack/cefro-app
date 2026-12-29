"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ds";

/**
 * What six students wrote to Umid on Telegram. He confirmed on 29 Dec that they agreed to be shown here. Their own words, only
 * shortened ("…"), never corrected; the pictures are cut from his screenshots, without profile photos. If a student changes their
 * mind, delete the entry here and the picture in public/fikrlar.
 */
const QUOTES = [
  { id: "s", h: 473, name: "С.", tag: "2 kun tayyorlandi", date: "15-dekabr", text: "чикдим хозир имтихондан жуда зор болди … 2 кун таййоргарлик учун агар бошка нарсадан таййорлансам билмадим хатто гапириб хам чиколмасам керак … жуда фойдали апп яратибсиз" },
  { id: "ruxshona", h: 440, name: "Рухшона", tag: "4 kun tayyorlandi", date: "21-dekabr", text: "men shu cefrodan foydalanib anca osonlashdm speakingm kuchaydi … qoganlarga ham tavsiya qlaman 4kunda meni kuchaytirsa vapshshe zor" },
  { id: "avazovich", h: 197, name: "Avazovich", tag: "AI tekshiruv haqida", date: "21-dekabr", text: "Manga Ai yoqdi hatolarimi aytib chuntirib misolla qiberdi gapirishga" },
  { id: "davlat", h: 365, name: "Давлат", tag: "Imtihondan keyin", date: "15-dekabr", text: "kop savollarga example tayyorladim va gapirib kordim keyin imtixonga bordim va sizning satitizgagi narsalar tushud" },
  { id: "ts", h: 217, name: "Т.С", tag: "Mashq paytida", date: "14-dekabr", text: "vapshe foyda bolyapti mazza qilyapman hech bunaqa speaking practise qimagandim" },
  { id: "ilyos", h: 194, name: "Илёс", tag: "Imtihondan keyin", date: "15-dekabr", text: "kecha krb chqdm examga yaxshi foyda berdi" },
] as const;

/**
 * The row moves slowly by itself and can be swiped (Umid, 29 Dec). It stands still under a finger, mouse or keyboard focus, for 2.5 s
 * after any of them, while a message is open, off screen, and always with "reduce motion". The second set of cards is a copy that makes
 * the loop seamless; it is added in the browser, so the page itself carries each message once.
 */
export function StudentQuotes() {
  const row = useRef<HTMLDivElement>(null);
  const held = useRef(false);
  const wait = useRef(0);
  const [open, setOpen] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** The width of one set of cards: jumping back by it cannot be seen. 0 until the copy is there. */
  const setWidth = () => {
    const cards = row.current?.querySelectorAll<HTMLElement>("figure");
    return cards && cards.length > QUOTES.length ? cards[QUOTES.length].offsetLeft - cards[0].offsetLeft : 0;
  };

  useEffect(() => {
    const box = row.current;
    if (!box || !("IntersectionObserver" in window)) return;
    const seen = new IntersectionObserver(([e]) => setMoving(e.isIntersecting && !calm()), { rootMargin: "100px" });
    seen.observe(box);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    const box = row.current;
    if (!box || !moving || open) return;
    let frame = 0;
    let last = 0;
    let at: number | null = null;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const step = Math.min(50, now - (last || now));
      last = now;
      const set = setWidth();
      if (held.current || now < wait.current || !set) {
        at = null;
        return;
      }
      at = ((at ?? box.scrollLeft) + step * 0.04) % set;
      box.scrollLeft = at;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [moving, open]);

  const hold = () => {
    held.current = true;
  };
  const letGo = () => {
    held.current = false;
    wait.current = performance.now() + 2500;
  };
  const go = (way: 1 | -1) => {
    const box = row.current;
    if (!box) return;
    wait.current = performance.now() + 2500;
    const set = setWidth();
    if (way < 0 && box.scrollLeft < 380) box.scrollLeft += set;
    if (way > 0 && set && box.scrollLeft >= set) box.scrollLeft -= set;
    box.scrollBy({ left: way * Math.min(370, box.clientWidth * 0.86), behavior: calm() ? "auto" : "smooth" });
  };

  const cards = moving || open ? [...QUOTES, ...QUOTES] : QUOTES;
  return (
    <>
      <div
        ref={row}
        role="group"
        aria-label="O‘quvchilar fikri"
        tabIndex={0}
        className="lp-quotes"
        onPointerDown={hold}
        onPointerUp={(e) => e.pointerType !== "mouse" && letGo()}
        onPointerCancel={letGo}
        onTouchStart={hold}
        onTouchEnd={letGo}
        onTouchCancel={letGo}
        // A phone sends a pretend mouse and focus after a tap: only a real mouse or the keyboard keeps the row still.
        onMouseEnter={() => window.matchMedia("(hover: hover)").matches && hold()}
        onMouseLeave={letGo}
        onWheel={() => (wait.current = performance.now() + 2500)}
        onFocus={(e) => e.target.matches(":focus-visible") && hold()}
        onBlur={letGo}
      >
        {cards.map((q, i) => {
          const copy = i >= QUOTES.length;
          const shown = open === q.id;
          return (
            <figure key={i} aria-hidden={copy || undefined}>
              <p>
                <b>{q.tag}</b> <span>{q.date}</span>
              </p>
              {shown ? (
                // eslint-disable-next-line @next/next/no-img-element -- a small ready-made file, opened by a tap
                <img src={`/fikrlar/${q.id}.webp`} width={640} height={q.h} alt={`${q.name} yozgan Telegram xabari`} />
              ) : (
                <blockquote>“{q.text}”</blockquote>
              )}
              <figcaption>
                <b>{q.name}</b>
                <button
                  type="button"
                  aria-expanded={shown}
                  tabIndex={copy ? -1 : undefined}
                  onClick={(e) => {
                    setOpen(shown ? null : q.id);
                    // A card at the edge comes to the middle, so the whole message is read.
                    if (!shown) e.currentTarget.closest("figure")?.scrollIntoView({ inline: "center", block: "nearest", behavior: calm() ? "auto" : "smooth" });
                  }}
                >
                  {shown ? "Yopish" : "Telegramdagi asl xabar"}
                </button>
              </figcaption>
            </figure>
          );
        })}
      </div>
      <div className="lp-arrows">
        <button type="button" aria-label="Oldingi fikrlar" onClick={() => go(-1)}><Icon name="chevronLeft" /></button>
        <button type="button" aria-label="Keyingi fikrlar" onClick={() => go(1)}><Icon name="chevronRight" /></button>
      </div>
    </>
  );
}
