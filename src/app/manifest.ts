import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PICKLOO — Chicken Pickle from Inaruwa, Nepal",
    short_name: "Pickloo",
    description:
      "Small-batch chicken pickle from Inaruwa, Sunsari. Cash on delivery across Nepal.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fff8f2",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
