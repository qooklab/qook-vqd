import type { MetadataRoute } from "next";

/**
 * Keeps crawlers away from the pages that call outside services on every visit.
 * Stock detail pages load a KIS chart, and /api/ serves data rather than pages.
 * The list itself (/stocks) stays open. Only well-behaved crawlers obey this file.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/stocks/", "/manage"] }] };
}
