import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-02-18T00:00:00.000Z");

  return [
    {
      url: "https://md.built.systems",
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
