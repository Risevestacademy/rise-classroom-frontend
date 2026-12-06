import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // The landing page, sign-up, sign-in and privacy policy (see sitemap.ts).
      allow: "/",
      // Signed-in areas, invite and reset links, and internal previews have
      // nothing for crawlers.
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
        "/sign-in",
        "/sign-up",
        "/privacy-policy",
        "/forgot-password",
        "/showcase/demo/",
        "/mascot-preview/",
        "/recorder/",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
