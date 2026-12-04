import type { MetadataRoute } from "next";

/** Lets phones add CEFRO to the home screen with its own icon (the black tile from the logo set). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CEFRO — CEFR speaking mashqi",
    short_name: "CEFRO",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#EBEBED",
    theme_color: "#111113",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
