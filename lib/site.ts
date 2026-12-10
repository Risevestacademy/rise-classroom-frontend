import type { Metadata } from "next";

/**
 * Public origin used for canonical URLs, the sitemap and absolute OG image links.
 * www, because the bare domain redirects there.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.riseclassroom.com"
).replace(/\/$/, "");

export const SITE_NAME = "Rise Classroom";

export const SITE_TITLE = `${SITE_NAME} — Turn learning into real progress`;

export const SITE_DESCRIPTION =
  "Rise Classroom brings classes, learning materials, assignments and learner progress together in one platform for educators and organizations.";

/**
 * A public page's title, description, canonical and share tags. Its own
 * openGraph and twitter replace the root layout's, so both are set in full.
 */
export function pageMetadata({
  path,
  title,
  description,
}: {
  path: string;
  /** Omit for the home page, which uses the site title. */
  title?: string;
  description: string;
}): Metadata {
  const shareTitle = title ? `${title} | ${SITE_NAME}` : SITE_TITLE;
  return {
    ...(title && { title }),
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      url: path,
      title: shareTitle,
      description,
    },
    twitter: { card: "summary_large_image", title: shareTitle, description },
  };
}
