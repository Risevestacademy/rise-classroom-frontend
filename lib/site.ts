/** Public origin used for canonical URLs, the sitemap and absolute OG image links. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://riseclassroom.com"
).replace(/\/$/, "");

export const SITE_NAME = "Rise Classroom";

export const SITE_DESCRIPTION =
  "Rise Classroom brings classes, learning materials, assignments and learner progress together in one platform for educators and organizations. Run learning tracks, curriculum and live sessions in one connected classroom.";
