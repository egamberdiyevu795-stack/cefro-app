"use client";

/**
 * The CEFRO logo: the speech-bubble C with its orange voice dot, and the wordmark, as one inline SVG.
 * Source files (all sizes, light and dark) live outside the repo; this copy is outlined so it needs no font.
 * A client component on purpose: its drawing is then sent once, in the shared script, and not again in the data of every page
 * (the not-found screen, which Next.js packs into every page, has the logo too: 1.6 KB gzip each time).
 * Black parts follow currentColor, so the logo takes the text colour of wherever it sits.
 */
export function LogoLockup({ className }: { className?: string }) {
  return (
    <svg viewBox="106 106 1200 300" className={className} aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M401.6,220 A150,150 0 0 0 106,256 L106,386 Q106,406 126,406 L256,406 A150,150 0 0 0 401.6,292 L316,292 A70,70 0 1 1 316,220 Z" />
      <circle cx="256" cy="256" r="32" fill="#F26A21" />
      <path fill="currentColor" d="M579.1 348.9C621.3 348.9 652.7 322.9 658.4 282.8H620.9C616.3 304 600.9 316 579.6 316C548.9 316 531.1 292.7 531.1 256.1C531.1 219.3 549.1 196 579.6 196C601 196 616.6 208.2 620.8 229.4H658.4C652.7 189.2 621.3 163.1 579.1 163.1C529.6 163.1 493.6 198.6 493.6 256.1C493.6 313.3 529.7 348.9 579.1 348.9ZM679 346H808.2V314.1H716.3V270.6H801.3V239.6H716.3V197.9H808.2V166H679ZM829.4 346H866.7V273H948.6V242.1H866.7V197.9H954.6V166H829.4ZM973.3 346H1010.5V283.1H1043.2C1043.3 283.1 1043.4 283.1 1043.5 283.1L1075.4 346H1115.3L1079.2 276.1C1099.3 266.8 1111.3 248.9 1111.3 225.1C1111.3 188.8 1085.9 166 1045.3 166H973.3ZM1010.5 253.2V196.9H1043C1062.7 196.9 1074.9 207.9 1074.9 225.1C1074.9 242.2 1062.7 253.2 1043.2 253.2ZM1213.2 348.9C1261.7 348.9 1298.2 313.4 1298.2 256.1C1298.2 198.7 1261.7 163.1 1213.2 163.1C1164.8 163.1 1128.4 198.7 1128.4 256.1C1128.4 313.1 1164.8 348.9 1213.2 348.9ZM1213.2 316C1185.5 316 1165.9 294.3 1165.9 256.1C1165.9 217.7 1185.5 196 1213.2 196C1241 196 1260.7 217.7 1260.7 256.1C1260.7 294.3 1241 316 1213.2 316Z" />
    </svg>
  );
}

/** The mark alone (speech-bubble C + orange dot), square, for the side rail where the full wordmark does not fit. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="106 106 300 300" className={className} aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M401.6,220 A150,150 0 0 0 106,256 L106,386 Q106,406 126,406 L256,406 A150,150 0 0 0 401.6,292 L316,292 A70,70 0 1 1 316,220 Z" />
      <circle cx="256" cy="256" r="32" fill="#F26A21" />
    </svg>
  );
}
