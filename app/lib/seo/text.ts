/**
 * SERP text budgets, and the composers that keep titles and descriptions inside
 * them.
 *
 * ── Why this file exists ──
 *
 * Measured on the live site 2026-12-06, across a 34-page sample of the sitemap:
 * 27 of 34 titles were over 60 characters (longest 88) and 26 of 34 descriptions
 * were over 160 (longest 226). Simulated across all 436 content URLs it was worse
 * — 399/436 titles and 410/436 descriptions over budget. Google truncates both,
 * so most of the site was showing a sentence cut mid-phrase in search results
 * while sitting at positions 6-10 with a 2.3% click-through rate.
 *
 * The lecture-section pages were the extreme case: 173-character titles carrying
 * two emoji and two course names. They left the sitemap on 2026-12-06 but are
 * still linked from every handout page and still `index, follow`, so they are
 * still crawled and still shown.
 *
 * ── The budgets ──
 *
 * Google renders titles by PIXEL width (~600px on desktop), not characters, so no
 * character count is exact. 60 is the conventional safe figure for mixed-case
 * Latin text and is what this file enforces. 155 is the equivalent for the
 * description; Google's own limit drifts between ~155 and ~160, so 155 leaves a
 * character of slack rather than sitting exactly on the edge.
 *
 * These are budgets for the text WE control. The root layout appends
 * ` | ExamPrep AI` through a title template, which costs 14 characters on every
 * page — content pages opt out with `title: { absolute }` and spend those
 * characters on the course name instead. Marketing pages keep the brand suffix,
 * where it is worth having and where titles are short anyway.
 */

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;

/** Joins a title's required part to its optional part. */
const SEP = " — ";

/**
 * A clamped phrase must not end on one of these. "Introduction to Public
 * Administration" cut to fit becomes "Introduction to Public", and
 * "Administrative Law and Accountability" becomes "Administrative Law and" —
 * both read as a sentence that got cut off, which is exactly the impression this
 * file exists to remove.
 */
const TRAILING_FILLER =
  /[\s,;:/&+-]*\s(?:and|or|of|to|the|in|for|with|a|an|on|at|by|from|its|their)$/i;

/** A clamped phrase keeping less than this share of the original is discarded. */
const MIN_KEPT_RATIO = 0.6;

/** Emoji and other pictographs, which the handout splitter prefixes to lecture titles. */
const PICTOGRAPHS =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/gu;

/** Collapse whitespace, drop emoji, normalise the dash variants to a plain one. */
export function cleanPhrase(s: string): string {
  return s
    .replace(PICTOGRAPHS, " ")
    .replace(/[‒-―]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Truncate to `max` on a word boundary — never mid-word — and never leaving a
 * dangling conjunction or preposition.
 */
export function clampWords(s: string, max: number): string {
  const clean = cleanPhrase(s);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const sp = cut.lastIndexOf(" ");
  let out = sp > 0 ? cut.slice(0, sp) : cut.slice(0, max);
  // Repeat: "Governance, Democracy and" -> "Governance, Democracy".
  for (let i = 0; i < 3; i++) {
    const next = out.replace(TRAILING_FILLER, "").replace(/[\s,;:/&+-]+$/, "");
    if (next === out) break;
    out = next;
  }
  return out;
}

/**
 * The optional half of a title, fitted to whatever room is left — or null when
 * what survives would read as a fragment, in which case the caller omits it
 * entirely. Dropping the course name is better than showing a third of it.
 */
export function fitDetail(detail: string | undefined, room: number): string | null {
  if (!detail) return null;
  const clean = cleanPhrase(detail);
  if (!clean) return null;
  if (clean.length <= room) return clean;
  if (room < 8) return null;
  const clamped = clampWords(clean, room);
  if (clamped.length < room * 0.5) return null;
  if (clamped.length < clean.length * MIN_KEPT_RATIO) return null;
  if (!clamped.includes(" ")) return null;
  return clamped;
}

/**
 * `core` is the part that must survive — course code, term, what the page is.
 * `detail` is appended after an em dash only if it fits in full or clamps to
 * something that still reads as a phrase.
 */
export function composeTitle(
  core: string,
  detail?: string,
  max: number = TITLE_MAX,
): string {
  const head = cleanPhrase(core);
  const tail = fitDetail(detail, max - head.length - SEP.length);
  return tail ? `${head}${SEP}${tail}` : head;
}

/**
 * Safety net for descriptions. Copy should be written to fit; this guarantees it,
 * trimming on a sentence boundary when there is one and a word boundary
 * otherwise, so a clamped description never ends mid-word.
 */
export function clampDescription(
  s: string,
  max: number = DESCRIPTION_MAX,
): string {
  const clean = cleanPhrase(s);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "));
  if (stop > max * 0.6) return clean.slice(0, stop + 1);
  const sp = cut.lastIndexOf(" ");
  return (sp > 0 ? cut.slice(0, sp) : cut.slice(0, max)).replace(
    /[\s,;:/&+-]+$/,
    "",
  );
}

/**
 * "📘 Lecture 23 — Preprocessor → 📘 Lecture 28 — Dynamic Memory Management"
 *   -> "Lecture 23: Preprocessor"
 *
 * The splitter names a part after the range of lectures it covers, which is
 * useful on the page and useless in a SERP — it doubles the length for no extra
 * meaning. Keep the first lecture only.
 */
export function sectionTopic(pageTitle: string): string {
  const first = pageTitle.split("→")[0];
  return cleanPhrase(first).replace(/^(Lecture\s+\d+)\s*[-:]\s*/i, "$1: ");
}
