/**
 * Central SEO / site configuration.
 *
 * Product: ExamPrep AI — an independent, AI-powered exam-preparation platform
 * for Virtual University of Pakistan (VU) students. It is NOT affiliated with
 * Virtual University; that disclaimer lives in the footer / privacy / terms.
 *
 * IMPORTANT: set NEXT_PUBLIC_SITE_URL in your environment to the real
 * production origin (the chosen domain is https://vuexamprep.com). It is used
 * as `metadataBase` and to build absolute canonical, OpenGraph, sitemap and
 * robots URLs. The fallback is only a safe default for local development.
 */
export const siteConfig = {
  name: "ExamPrep AI",
  // No trailing slash. Override per environment via NEXT_PUBLIC_SITE_URL.
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://vuexamprep.com").replace(
    /\/$/,
    "",
  ),
  // The homepage title is `${name} — ${tagline}`, so the tagline carries a
  // ~45-character budget. The old one made it 70 and Google cut it.
  tagline: "AI Exam Prep for Virtual University Students",
  // Measured 2026-12-06: the previous value was 184 characters despite a comment
  // claiming ~155, and it is the fallback description for the homepage and every
  // page that does not set its own. "Independent" signals the non-affiliation
  // stance without over-claiming.
  description:
    "Independent AI exam prep for Virtual University (VU) students: adaptive MCQ practice, solved past-paper MCQs, AI explanations and handouts.",
  locale: "en_PK",
  supportEmail: "support@vuexamprep.com",

  /**
   * The person behind the site, used for schema.org `BlogPosting.author`.
   *
   * WHY a Person and not the Organization: every post previously attributed to
   * "ExamPrep AI", with `author` set to the Organization. For exam content —
   * where a wrong answer costs a student marks — Google's quality guidance and
   * every answer engine weigh *named human* authorship. An org byline is the
   * weakest possible signal on YMYL-adjacent educational material.
   *
   * INCOMPLETE ON PURPOSE: a name alone is thin E-E-A-T. `bio` is deliberately
   * short and strictly factual — nothing about credentials, enrolment or
   * experience has been invented. Replace it with your own words, and add
   * `sameAs` profiles once they exist; that is what turns a byline into a trust
   * signal rather than a label.
   */
  author: {
    name: "Kashan Iqbal",
    /** Where the Person entity is described. */
    profilePath: "/about",
    bio: "Kashan Iqbal builds and maintains ExamPrep AI, an independent study tool for Virtual University of Pakistan students.",
    /** Public profiles (LinkedIn, GitHub, X…). Empty until real URLs exist — never invent these. */
    sameAs: [] as readonly string[],
  },
} as const;

/** Absolute URL helper. Accepts a path like "/blog" or a full URL. */
export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${siteConfig.url}${path.startsWith("/") ? path : `/${path}`}`;
}
