// Tailwind v4 puts every rule inside CSS cascade layers (@layer base, components, utilities). A browser without layers
// (Chrome / Android WebView before 99, Samsung Internet before 18, older built-in phone browsers) drops those blocks
// whole, so the page shows with no design at all: a student's phone did exactly that on 11 Dec 2026. The cascade-layers
// plugin runs after Tailwind and rewrites the layers into plain rules with the same priority order, so every browser
// reads them; modern browsers see the same design as before.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
    "@csstools/postcss-cascade-layers": {},
  },
};

export default config;
