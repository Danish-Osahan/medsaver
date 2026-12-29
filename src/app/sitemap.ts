import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const TOP_MEDICINES = [
  "dolo-650-tablet",
  "omez-20mg-capsule",
  "thyronorm-50mcg-tablet",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SITE_URL + "/", lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: SITE_URL + "/calculator", lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: SITE_URL + "/about", lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: SITE_URL + "/play", lastModified: now, changeFrequency: "monthly", priority: 0.3 },
    ...TOP_MEDICINES.map((slug) => ({
      url: SITE_URL + "/medicine/" + slug,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    { url: SITE_URL + "/generic/511", lastModified: now, changeFrequency: "weekly", priority: 0.6 },
  ];
}
