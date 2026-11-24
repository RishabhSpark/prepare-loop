import type { MetadataRoute } from "next";

/**
 * Lets phones and desktop Chrome install Prepare Loop like an app: its own window, the Loop
 * mark on the home screen, and straight into today's plan. The icons are in public/ and the
 * brand kit they come from is in docs/brand.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Prepare Loop",
    short_name: "Prepare Loop",
    description: "Interview prep and job search, on a loop.",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
