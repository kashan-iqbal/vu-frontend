/**
 * Course-code canonicalisation for the public /handout and /past-papers URLs.
 *
 * WHY: the backend is case-insensitive, so /handout/CS201/finalterm,
 * /handout/cs201/finalterm and /handout/Cs201/finalterm all used to return 200
 * — each with a SELF-referential canonical. Every course therefore exposed an
 * indexable duplicate per casing variant, and Google had to pick a winner and
 * file the rest under "Duplicate / not indexed".
 *
 * ONE canonical spelling: uppercase, which is what the API list and the sitemap
 * already emit. `middleware.ts` 308-redirects every other casing onto it, so old
 * lowercase links keep working without minting duplicate URLs.
 *
 * Deliberately NOT marked "server-only": middleware imports this too.
 */

/** The canonical spelling of a course code as it appears in a URL. */
export function canonicalCourseCode(code: string): string {
  return code.toUpperCase();
}

/** True when `code` is already in its canonical spelling. */
export function isCanonicalCourseCode(code: string): boolean {
  return code === canonicalCourseCode(code);
}

/**
 * Codes the backend holds content under that must never become a public page.
 *
 * `MISC` was a real one: /past-papers/MISC/midterm was live, `index, follow`
 * and in the sitemap on 2026-12-06, titled "MISC - Midterm Past Papers". It is
 * not a course, so it can only dilute crawl budget and look like filler to a
 * quality rater.
 *
 * Filtered HERE rather than in the sitemap, because the same list feeds
 * `generateStaticParams` (which with `dynamicParams = false` decides whether the
 * URL exists at all) and the /courses link grid. One guard covers all three.
 */
const NON_COURSE_CODES = new Set(["MISC", "TEST", "DEMO", "NA", "NONE", "OTHER"]);

/**
 * True when `code` looks like a real VU course code and may be published.
 *
 * VU codes are 2-5 letters followed by 3-4 digits (CS201, MGMT628, URDU101).
 * Anything else is a data-entry artefact.
 */
export function isPublishableCourseCode(code: string): boolean {
  const c = canonicalCourseCode(code).trim();
  if (NON_COURSE_CODES.has(c)) return false;
  return /^[A-Z]{2,5}[0-9]{3,4}$/.test(c);
}
