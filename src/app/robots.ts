import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: "https://md.built.systems/sitemap.xml",
    host: "https://md.built.systems",
  };
}
