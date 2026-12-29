import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MedSaver — Jan Aushadhi price comparison",
    short_name: "MedSaver",
    description:
      "Compare Indian branded medicine prices with the same-salt Jan Aushadhi generic.",
    start_url: "/",
    display: "standalone",
    background_color: "#070B09",
    theme_color: "#070B09",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
