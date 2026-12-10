import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // The landing page, pricing and legal pages are listed in sitemap.ts.
      allow: "/",
      // Signed-in areas, invite and reset links, and internal previews have
      // nothing for crawlers. Sign-in and sign-up stay crawlable so their
      // robots meta tags are seen.
      disallow: [
        "/admin/",
        "/platform-admin/",
        "/instructor/",
        "/mentor/",
        "/student/",
        "/live/",
        "/recorder",
        "/onboarding",
        "/apply/",
        "/forgot-password",
        "/mascot-preview",
        "/api/",
        "/showcase/demo/",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
