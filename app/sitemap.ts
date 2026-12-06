import type { MetadataRoute } from "next";
import { siteConfig } from "./lib/seo/site";
import { blogPosts } from "./data/blog";
import { listHandoutKeys } from "./lib/api/handout.server";
import { listPastQuizKeys } from "./lib/api/pastQuiz.server";

/**
 * Dynamic XML sitemap covering only publicly indexable pages (marketing, blog,
 * handouts and past papers). Authenticated app routes are excluded (see robots.ts).
 *
 * Handout and past-paper URLs come from the API's real lists, so we only ever submit
 * pages that have content — submitting empty/404 URLs wastes crawl budget and gets
 * them dropped as thin pages.
 *
 * `lastModified` POLICY — read this before adding one back:
 * Every URL except the blog posts used to carry `lastModified: new Date()`, i.e. the
 * moment the sitemap happened to be regenerated. 443 of 462 URLs therefore claimed to
 * have changed *today, every day*. Google only honours <lastmod> when it reflects a
 * real content-change date and discounts it otherwise — so the site had no way to
 * signal "these pages were fixed, please recrawl", which is exactly what was needed
 * after the 2026-08 noindex incident.
 *
 * Omitting <lastmod> is strictly better than fabricating one.
 *
 * 2026-11-10: the backend list endpoints NOW expose a per-item `updatedAt` (Mongo
 * timestamps for handouts, $max of the pair's MCQs for past papers), so handout
 * and past-paper URLs finally carry a REAL <lastmod>. This is the condition the
 * note above said to wait for. Still never fabricate: a missing `updatedAt` emits
 * no <lastmod> at all rather than today's date.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;

  // The newest post date is a REAL modification date for the blog index.
  const newestPost = blogPosts
    .map((post) => post.date)
    .filter(Boolean)
    .sort()
    .at(-1);

  const staticRoutes: MetadataRoute.Sitemap = [
    // `base`, NOT `${base}/` — the homepage's own canonical is the no-slash
    // spelling and we cannot change that: Next normalises trailing slashes out of
    // every metadata URL while `trailingSlash` is false, so even an explicit
    // `absoluteUrl("/")` in app/page.tsx renders as https://vuexamprep.com
    // (verified on the built output 2026-12-06). Google normalises the two to the
    // same URL, so this is only about our own signals agreeing; the sitemap is
    // the side that can bend without touching all 1,783 other URLs.
    { url: base, changeFrequency: "weekly", priority: 1 },
    // The public course directory — the crawl entry point into all 436 handout and
    // past-paper pages, which had zero inbound internal links before 2026-10-31.
    // High priority because it is now the hub the whole content surface hangs off.
    { url: `${base}/courses`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/features`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/about`, changeFrequency: "monthly", priority: 0.6 },
    {
      url: `${base}/blog`,
      ...(newestPost ? { lastModified: new Date(newestPost) } : {}),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    { url: `${base}/contact`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];

  const blogRoutes: MetadataRoute.Sitemap = blogPosts.map((post) => ({
    url: `${base}/blog/${post.slug}`,
    ...(post.date ? { lastModified: new Date(post.date) } : {}),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  // Only handouts that actually exist in the API (empty ones 404 and must never be
  // submitted). listHandoutKeys() THROWS if the API is unreachable rather than
  // returning [] — see the guard below for why that matters.
  const handoutKeys = await listHandoutKeys();
  const handoutRoutes: MetadataRoute.Sitemap = handoutKeys.map((k) => ({
    url: `${base}/handout/${k.code}/${k.examType}`,
    ...(k.updatedAt ? { lastModified: new Date(k.updatedAt) } : {}),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // ── HANDOUT PART URLS ARE DELIBERATELY NOT SUBMITTED (2026-12-06) ──
  //
  // The 1,319 part URLs used to be listed here. Removing them is a CRAWL-BUDGET
  // decision, not a quality one: the pages stay live, stay indexable and stay
  // linked from their term page, so Google can still reach and index them. They
  // are simply no longer *requested* all at once.
  //
  // WHY, measured from the GSC Page Indexing export:
  //   Oct  5-23 (571 URLs known):  indexed 46 -> 138,  +5.11 pages/day
  //   Oct 24     publishing the parts took known URLs 571 -> 1,996 (3.5x)
  //   Oct 24 - Nov 30 (1,996 known): indexed 214 -> 202, -0.32 pages/day
  //
  // A working recovery stopped dead the day the URL count quadrupled. Crawl
  // budget is allocated by site authority, not by how many URLs you submit, so
  // 3.5x the URLs meant the same budget spread thin and nothing crawled deeply
  // enough to index. A 24-URL sample found 0 of the part pages had EVER been
  // crawled, 37 days after publication.
  //
  // It compounded with robots.txt blocking /courses (fixed in the same commit):
  // the parts had no internal links either, so no PageRank justified the crawl.
  //
  // HOW TO RE-ADD: wait until coverage is back above 25% and climbing, then add
  // the parts back in batches of ~200 (slice handoutKeys), not all 1,319 at once.
  // The generator still exists - buildHandoutPages() in lib/handoutSections.ts.

  // Only pairs that actually have past-paper MCQs (count-gated server-side), so we
  // never submit an empty past-papers page.
  const pastPaperKeys = await listPastQuizKeys();
  const pastPaperRoutes: MetadataRoute.Sitemap = pastPaperKeys.map((k) => ({
    url: `${base}/past-papers/${k.code}/${k.examType}`,
    ...(k.updatedAt ? { lastModified: new Date(k.updatedAt) } : {}),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // A sitemap that suddenly lists 26 URLs instead of ~460 is worse than no
  // regeneration at all: it un-submits the entire content surface. The listers throw
  // on an unreachable API, but a *successful* empty response would slip through — so
  // fail loudly here too. During ISR, Next keeps serving the last good sitemap.
  if (handoutRoutes.length === 0 && pastPaperRoutes.length === 0) {
    throw new Error(
      "Sitemap: the API returned no handouts AND no past papers. Refusing to " +
        "publish a truncated sitemap — keeping the previous one instead.",
    );
  }

  return [
    ...staticRoutes,
    ...blogRoutes,
    ...handoutRoutes,
    ...pastPaperRoutes,
  ];
}
