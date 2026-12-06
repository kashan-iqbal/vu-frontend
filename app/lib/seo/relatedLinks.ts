/**
 * Picks "related course" links for a content page from the sections that
 * ACTUALLY exist, using a widening cascade so the block is never empty.
 *
 * WHY THIS EXISTS — measured on the built output 2026-12-06:
 *
 *   /past-papers/ACC301/finalterm   0 outgoing body links
 *   /past-papers/CS201/finalterm    3
 *   /past-papers/ENG301/midterm     5
 *
 * Past-paper pages are among the richest documents on the site (median 2,637
 * visible words, p90 4,198) and some of them passed on nothing at all: they
 * absorbed crawl equity and were terminal nodes in the link graph.
 *
 * The old approach was `getRelatedCourses(code, 6)` filtered down to the codes
 * that have papers for this term. It collapsed to zero in two common cases:
 *
 *   1. The course is not in the static 289-course catalogue at all, so
 *      `getCourseByCode` returns undefined and the subject group is empty.
 *      ACC301 is exactly this — one of the 24 codes with no catalogue entry.
 *   2. The course IS known, but none of its same-subject siblings happen to
 *      have papers for that particular term.
 *
 * So the cascade below never depends on the catalogue alone:
 *
 *   tier 1  same subject group (catalogue)  — the strongest topical tie
 *   tier 2  same alphabetic code prefix     — works with NO catalogue entry,
 *                                             which is where tier 1 fails
 *   tier 3  rotated top-up                  — guarantees a non-empty block
 *
 * Tier 3 rotates the sorted pool starting just after this course's own code
 * rather than taking the alphabetical head. A plain alphabetical top-up would
 * funnel every page's leftover links into the same handful of ACC/BIF courses,
 * concentrating internal PageRank instead of spreading it. Rotation is still
 * fully deterministic, so the prerendered HTML is stable across builds.
 *
 * Only codes present in `keys` are ever returned, so this can never emit a link
 * to a page that 404s — both content routes set `dynamicParams = false`.
 */

export type SectionKey = { code: string; examType: string };

/** "ACC301" -> "ACC". The alphabetic stem VU uses as its subject prefix. */
export function codePrefix(code: string): string {
  return (code.toUpperCase().match(/^[A-Z]+/) ?? [""])[0];
}

export function pickRelatedCodes({
  code,
  examType,
  keys,
  subjectSiblings = [],
  limit = 10,
}: {
  code: string;
  examType: string;
  /** Every section that exists, from the route's own key lister. */
  keys: readonly SectionKey[];
  /** Codes in the same catalogue subject group, best-first. May be empty. */
  subjectSiblings?: readonly string[];
  limit?: number;
}): string[] {
  const self = code.toUpperCase();

  // The only codes we are allowed to link: same exam type, not this course.
  const pool = new Set(
    keys
      .filter((k) => k.examType === examType)
      .map((k) => k.code.toUpperCase())
      .filter((c) => c !== self),
  );

  const out: string[] = [];
  const take = (candidate: string) => {
    const c = candidate.toUpperCase();
    if (out.length >= limit) return;
    if (c === self || !pool.has(c) || out.includes(c)) return;
    out.push(c);
  };

  // tier 1 — same subject group, in the catalogue's own order
  for (const c of subjectSiblings) take(c);

  const sorted = [...pool].sort();

  // tier 2 — same code prefix
  if (out.length < limit) {
    const prefix = codePrefix(self);
    for (const c of sorted) {
      if (out.length >= limit) break;
      if (codePrefix(c) === prefix) take(c);
    }
  }

  // tier 3 — rotated top-up, so the block is never empty
  if (out.length < limit && sorted.length > 0) {
    const after = sorted.findIndex((c) => c > self);
    const start = after === -1 ? 0 : after;
    for (let i = 0; i < sorted.length && out.length < limit; i++) {
      take(sorted[(start + i) % sorted.length]);
    }
  }

  return out;
}
