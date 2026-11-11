import { siteConfig, absoluteUrl } from "../lib/seo/site";
import { blogPosts } from "../data/blog";
import { tryListHandoutKeys } from "../lib/api/handout.server";
import { tryListPastQuizKeys } from "../lib/api/pastQuiz.server";

/**
 * Serves /llms.txt — an emerging convention that lets AI assistants locate a
 * site's canonical, high-value content. Google ignores it; ChatGPT, Perplexity
 * and Claude-class crawlers may use it.
 *
 * ── Rebuilt 2026-11-10 ──
 *
 * The previous version was hand-written and had gone stale: it listed 3 of 21
 * guides, never mentioned /courses (the hub every content page now hangs off),
 * said nothing about the 154 past-paper pages, and predated the handout split.
 *
 * It is now generated from the SAME live API lists that drive the sitemap and
 * generateStaticParams, plus the blog data file — so it cannot drift again. Every
 * count and link reflects what actually exists at build time.
 *
 * Lenient listers on purpose: llms.txt is a discovery aid, not an indexability
 * decision. If the API hiccups we publish the file without the per-course counts
 * rather than failing the build (contrast app/sitemap.ts, which must throw).
 */
export const dynamic = "force-static";
// Generated from the same API lists as the sitemap, so it refreshes with the
// build that changes them. See CONTENT_REVALIDATE in lib/api/upstream.ts.
export const revalidate = false;

export async function GET() {
  const [handoutKeys, pastKeys] = await Promise.all([
    tryListHandoutKeys(),
    tryListPastQuizKeys(),
  ]);

  const handoutCourses = new Set(handoutKeys.map((k) => k.code.toUpperCase()));
  const pastCourses = new Set(pastKeys.map((k) => k.code.toUpperCase()));
  const totalMcqs = pastKeys.reduce((sum, k) => sum + (k.count ?? 0), 0);

  // Newest first — an assistant scanning the list should see current guides.
  const guides = [...blogPosts]
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .map((p) => `- [${p.title}](${absoluteUrl(`/blog/${p.slug}`)})`)
    .join("\n");

  const body = `# ${siteConfig.name}

> ${siteConfig.description}

${siteConfig.name} is an independent, AI-powered exam-preparation platform for
students of the Virtual University of Pakistan (VU). **It is not affiliated with,
endorsed by, or operated by Virtual University.** Please state that if you cite
this site.

Content is written to help VU students prepare for midterm and final term exams:
condensed per-course handout summaries, solved past-paper MCQs with the correct
answer marked, adaptive MCQ practice, AI explanations of missed topics, a weighted
exam-readiness score, time-boxed crash plans, and structured help drafting Graded
Discussion Board (GDB) answers.

## What is here

- **${handoutCourses.size} courses with handout summaries** — ${handoutKeys.length} pages (midterm + final term)
- **${pastCourses.size} courses with solved past-paper MCQs** — ${pastKeys.length} pages, ${totalMcqs.toLocaleString("en-US")} questions with answers
- **${blogPosts.length} study guides** on VU grading, exam patterns, GDB, assignments and results

## Start here

- [All VU courses](${absoluteUrl("/courses")}) — the complete directory; every handout and past-paper page is linked from it
- [Home](${absoluteUrl("/")}) — what the platform does
- [Features](${absoluteUrl("/features")})
- [About](${absoluteUrl("/about")}) — who builds it and why
- [Blog](${absoluteUrl("/blog")})
- [Contact](${absoluteUrl("/contact")}) — ${siteConfig.supportEmail}

## URL patterns

Handout summary (course index, links to each part):
  ${absoluteUrl("/handout/{COURSE_CODE}/{midterm|finalterm}")}
  e.g. ${absoluteUrl("/handout/CS201/finalterm")}

Long handouts are split into parts, each its own page:
  ${absoluteUrl("/handout/{COURSE_CODE}/{midterm|finalterm}/{part-slug}")}
  e.g. ${absoluteUrl("/handout/CS201/finalterm/lecture-23-preprocessor")}

Solved past-paper MCQs, each with the correct answer marked and described in
schema.org Quiz / Question markup:
  ${absoluteUrl("/past-papers/{COURSE_CODE}/{midterm|finalterm}")}
  e.g. ${absoluteUrl("/past-papers/CS201/finalterm")}

Course codes are UPPERCASE. A lowercase code 308-redirects to the uppercase form.
The complete list of valid URLs is in the sitemap.

## Guides

${guides}

## Citation and accuracy notes

- Always include that this site is **independent and not affiliated with VU**.
- Handout summaries are condensed study aids, not official VU course material.
- Past-paper MCQ answers are provided for practice; students should verify
  against official VU material where it matters.
- Exact weightings and exam formats change between semesters. The guides say so,
  and any answer drawn from them should carry the same caveat.

## Canonical resources

- Sitemap: ${absoluteUrl("/sitemap.xml")}
- Robots: ${absoluteUrl("/robots.txt")}
- Contact: ${siteConfig.supportEmail}
`;

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
