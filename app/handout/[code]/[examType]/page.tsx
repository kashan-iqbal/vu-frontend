import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HandoutClient from "@/components/HandoutClient";
import HandoutAnchorForwarder from "@/components/HandoutAnchorForwarder";
import Footer from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { getCourseByCode, getRelatedCourses } from "@/lib/courses";
import { tryListPastQuizKeys } from "@/lib/api/pastQuiz.server";
import {
  EXAM_TYPES,
  getHandoutContent,
  isExamType,
  listHandoutKeys,
  tryListHandoutKeys,
  type ExamTypeValue,
} from "@/lib/api/handout.server";
import { siteConfig, absoluteUrl } from "@/lib/seo/site";
import { canonicalCourseCode } from "@/lib/courseCode";
import {
  splitHandout,
  buildHandoutPages,
  anchorIndex,
  pageForAnchor,
} from "@/lib/handoutSections";
import { composeTitle, clampDescription } from "@/lib/seo/text";

const termLabel = (t: ExamTypeValue) =>
  t === "midterm" ? "Midterm" : "Final Term";

/**
 * Pre-render a page for every handout that ACTUALLY EXISTS — driven by the API,
 * not by the static course catalogue. Courses without a handout never get a
 * page, which keeps thin/empty URLs out of Google's index. New handouts appear
 * automatically on the next revalidation.
 *
 * If the API is unreachable at build time this returns [] and pages are
 * generated on demand (ISR) instead of failing the build.
 */
/**
 * Only the codes emitted by `generateStaticParams` below are valid URLs. Anything
 * else returns a REAL 404 from the routing layer.
 *
 * WHY: `notFound()` inside this page renders with HTTP **200** on Vercel (verified
 * 2026-09-26 on an uncached MISS), so /handout/<anything>/<term> was a 200 + noindex
 * soft-404 — an unbounded URL space Google had to crawl and file. `dynamicParams =
 * false` is the only reliable way to get a true 404 here.
 *
 * TRADE-OFF: a newly-added handout is no longer picked up by the next ISR
 * revalidation — it needs a rebuild, because `generateStaticParams` runs only at
 * build time. Trigger a Vercel Deploy Hook after importing handouts.
 *
 * Safe ONLY because `listHandoutKeys()` now THROWS when the API is unreachable
 * (see lib/api/upstream.ts). If it still returned [] on failure, a build during an
 * API outage would 404 the entire catalogue.
 */
export const dynamicParams = false;

export async function generateStaticParams() {
  const keys = await listHandoutKeys();
  return keys.map((k) => ({ code: k.code, examType: k.examType }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string; examType: string }>;
}): Promise<Metadata> {
  const { code, examType } = await params;
  const codeUpper = canonicalCourseCode(code);

  // Every branch below sets its OWN canonical. Without this the early returns
  // inherited the root layout's `canonical: "/"`, so a broken handout page told
  // Google it was a duplicate of the homepage — which is why the pages poisoned in
  // 2026-08 got consolidated away rather than merely dropped.
  const canonical = `/handout/${codeUpper}/${examType}`;
  const notFoundMeta: Metadata = {
    title: "Handout not found",
    robots: { index: false, follow: false },
    alternates: { canonical },
  };

  if (!isExamType(examType)) return notFoundMeta;

  const handout = await getHandoutContent(codeUpper, examType);
  if (!handout) return notFoundMeta;

  /**
   * A handout row can EXIST with no content behind it. Measured 2026-12-06 by
   * fetching all 282 pairs: MTH634 midterm (44 bytes) and MTH634 finalterm
   * (48 bytes) contain only the `# MTH634 — … Summary` line and zero sections,
   * which is why MTH634/midterm was the thinnest page on the site at 165 words.
   *
   * `getHandoutContent` returns the row rather than null, so `notFound()` never
   * fires and the page shipped `index, follow` — a page titled "MTH634 Midterm
   * Handouts" with nothing to read is precisely the thin result Google crawls
   * once and then declines to index, and it drags the template's reputation with
   * it. noindex is the honest signal. The page stays reachable so existing links
   * and the /handout/MTH634 redirect keep working.
   *
   * NOT a 404: past papers for the course may still exist, and a hard 404 here
   * would also break the bare-code redirect in middleware.ts.
   */
  const sectionCount = splitHandout(handout.content).sections.length;
  if (sectionCount === 0) {
    return {
      title: { absolute: `${codeUpper} ${termLabel(examType)} Handout` },
      robots: { index: false, follow: true },
      alternates: { canonical },
    };
  }

  const label = termLabel(examType);
  const course = getCourseByCode(codeUpper);

  // Measured 2026-12-06: this template produced 82-char titles ("CS304 Object
  // Oriented Programming — Final Term Handouts & MCQs | ExamPrep AI") and
  // 219-char descriptions, so Google truncated both on nearly every page while
  // the site sat at positions 6-10 with a 2.3% click-through rate.
  //
  // `absolute` opts out of the root layout's " | ExamPrep AI" title template:
  // those 14 characters buy the course name instead, which is what a student
  // scanning results actually recognises. Course code FIRST because the GSC
  // queries are code-led ("eco404 handouts"), course name after the dash, and
  // composeTitle drops or word-clamps the name when it will not fit 60.
  const title = composeTitle(`${codeUpper} ${label} Handouts`, course?.title);
  const subject = course ? ` (${course.title})` : "";
  const description = clampDescription(
    `Revise ${codeUpper}${subject} for the VU ${label.toLowerCase()}: a concise handout summary with MCQ practice and AI topic review. Free, independent study tool.`,
  );

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: {
      title: `${title} | ${siteConfig.name}`,
      description,
      type: "article",
      url: absoluteUrl(canonical),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ code: string; examType: string }>;
}) {
  const { code, examType } = await params;
  const codeUpper = canonicalCourseCode(code);
  if (!isExamType(examType)) return notFound();

  // Server-fetched so the summary is in the initial HTML (crawlable). This
  // endpoint is public, so no access rules change — only where it's rendered.
  const handout = await getHandoutContent(codeUpper, examType);
  if (!handout) return notFound();

  const label = termLabel(examType);
  const course = getCourseByCode(codeUpper);
  const canonical = absoluteUrl(`/handout/${codeUpper}/${examType}`);
  const otherTerm = EXAM_TYPES.find((t) => t !== examType) as ExamTypeValue;
  const related = getRelatedCourses(codeUpper, 6);

  // Empty when the handout already fits in one page — it then renders in full.
  const split = splitHandout(handout.content);
  const handoutPages = buildHandoutPages(split);

  /**
   * ── ITEM 7: these pages were the thin bulk of the site ──
   *
   * Measured 2026-12-06 across the built output: 282 handout term pages, median
   * 370 visible words, 29 of them under 300 — against a median of 6,463 words on
   * the lecture-section pages and 2,637 on past papers. They are 16% of the
   * indexable catalogue and the hub every /courses click lands on first.
   *
   * The content was never missing: 280 of the 282 hold a median of 22 lecture
   * sections. The TEMPLATE was hiding it. The contents list printed each part's
   * first four section titles and then `+N more`, so a 22-lecture course showed
   * roughly eight topic names and swallowed the rest.
   *
   * So the full outline is rendered instead — every section title, each linking
   * to the part that holds it and anchored to its own heading. That is real,
   * unique-to-this-page content (no other page lists the whole term), it is the
   * text a student scans to decide whether this is the right page, and it is the
   * long-tail phrasing people search: "cs201 friend functions", not "cs201".
   *
   * Deliberately titles ONLY, not extracts. Pulling the opening lines of each
   * section onto this page would duplicate the part pages word for word, and
   * those are the pages that rank — self-inflicted duplicate content in exchange
   * for a word count.
   */
  const outline = split.sections.map((s) => ({
    title: s.title,
    slug: s.slug,
    part: pageForAnchor(handoutPages, s.slug),
  }));

  // Link to past papers only when they exist (that page now returns a hard 404 when
  // they don't). Deliberately the LENIENT lister: this decides a link, not
  // indexability, so an API hiccup must drop the link rather than fail the render.
  const pastKeys = await tryListPastQuizKeys();
  // Keep the KEY, not just a boolean: it carries the real MCQ count, and a
  // number in the link ("Practise 196 solved MCQs") is a far stronger reason to
  // click than "Want questions?" was.
  const pastKey = pastKeys.find(
    (k) => k.code.toUpperCase() === codeUpper && k.examType === examType,
  );
  const hasPastPapers = Boolean(pastKey);

  // Now that unknown codes return a HARD 404 (dynamicParams = false), every
  // outgoing /handout link must be checked against the real handout list. The
  // "related courses" block is built from the STATIC catalogue (289 courses), most
  // of which have no handout — unguarded it would emit up to 6 broken links per
  // page. Lenient lister: a missing list hides links, it never breaks the page.
  const handoutKeys = await tryListHandoutKeys();
  const existingHandouts = new Set(
    handoutKeys.map((k) => `${k.code.toUpperCase()}/${k.examType}`),
  );
  const hasHandout = (c: string, t: string) =>
    existingHandouts.size === 0 || existingHandouts.has(`${c.toUpperCase()}/${t}`);
  const hasOtherTerm = hasHandout(codeUpper, otherTerm);
  const relatedWithHandouts = related.filter((c) => hasHandout(c.code, examType));

  // Course- and term-specific intro so pages don't all share one templated line.
  const courseName = course ? `${codeUpper} (${course.title})` : codeUpper;
  const creditBit = course?.credits ? ` ${course.credits}-credit-hour` : "";
  const intro =
    examType === "midterm"
      ? `Everything you need to revise the first half of the${creditBit} ${courseName} syllabus for the Virtual University midterm — a concise handout summary, adaptive MCQ practice and AI topic review.`
      : `Prepare for the Virtual University final term of${creditBit} ${courseName}, which leans on the second half of the syllabus and is often partly cumulative — a concise handout summary, adaptive MCQ practice and AI topic review.`;

  const courseLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course ? `${codeUpper} — ${course.title}` : `${codeUpper} Handouts`,
    description: course
      ? `${label} handout summary, MCQ practice and AI topic review for ${codeUpper} (${course.title}) at Virtual University.`
      : `${label} handouts and MCQ practice for ${codeUpper} at Virtual University.`,
    courseCode: codeUpper,
    inLanguage: "en",
    url: canonical,
    provider: {
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
    },
    ...(course?.credits ? { numberOfCredits: course.credits } : {}),
    // Real Mongo timestamp, now exposed by the backend. Answer engines weigh
    // freshness heavily on exam material, where "is this still current?" is the
    // decisive question — and these pages carried no date at all.
    ...(handout.updatedAt ? { dateModified: handout.updatedAt } : {}),
  };

  /**
   * Measured 2026-12-06 on the built output: `/past-papers/*` and the 1,319
   * lecture-section pages both emitted a BreadcrumbList and these 282 term pages
   * did not — 61% of the indexable catalogue with no breadcrumb trail in search
   * results, for no reason other than the template never got it.
   *
   * The crumbs match the FIRST THREE of the section page's four exactly
   * (see [section]/page.tsx), so a student clicking down from /courses sees one
   * consistent trail rather than two shapes of it. Every item is a URL that
   * really exists and really links here: /courses lists this page, and this page
   * lists the parts.
   */
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      {
        "@type": "ListItem",
        position: 2,
        name: "All VU courses",
        item: absoluteUrl("/courses"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `${codeUpper} ${label} handout`,
        item: canonical,
      },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbLd} />
      <JsonLd data={courseLd} />
      <div className="mx-auto max-w-3xl px-4 pt-10">
        <p className="text-sm font-medium text-teal-600">VU {label} Exam Prep</p>
        <h1 className="mt-1 text-2xl font-bold text-blue-900 sm:text-3xl">
          {course ? `${codeUpper} — ${course.title}` : `${codeUpper} Handouts`}
        </h1>
        <p className="mt-3 text-slate-600">
          {intro} An independent study tool — not affiliated with VU.
        </p>
        {hasPastPapers && (
          <p className="mt-3 text-sm text-slate-500">
            Want questions?{" "}
            <a
              className="font-medium text-teal-600 hover:text-teal-700"
              href={`/past-papers/${codeUpper}/${examType}`}
            >
              Practise {pastKey?.count ? `${pastKey.count} solved ` : ""}
              {codeUpper} {label.toLowerCase()} past paper MCQs
            </a>{" "}
            with the correct answer marked.
          </p>
        )}
      </div>

      {/* ── Split handouts show CONTENTS here; the text lives on part pages ──
          This template averaged 466 KB of HTML (worst: 1.59 MB) and two of four
          pages tested could not finish loading in Lighthouse at all. Long handouts
          are now grouped into ~50 KB parts, so this page becomes the index.
          Handouts already small enough are rendered in full, exactly as before. */}
      {handoutPages.length > 0 ? (
        <>
          <HandoutAnchorForwarder
            basePath={`/handout/${codeUpper}/${examType}`}
            anchorMap={anchorIndex(handoutPages)}
          />

          <nav
            aria-label={`${codeUpper} handout contents`}
            className="mx-auto max-w-3xl px-4 pb-12 pt-8"
          >
            <h2 className="text-lg font-semibold text-blue-900">
              What the {codeUpper} {label.toLowerCase()} handout covers
            </h2>
            <p className="mt-2 text-slate-600">
              {outline.length} topics, split across {handoutPages.length}{" "}
              {handoutPages.length === 1 ? "part" : "parts"} so each one loads
              fast on mobile data
              {outline.length > 1 ? (
                <>
                  {" "}
                  — from <strong>{outline[0].title}</strong> through to{" "}
                  <strong>{outline[outline.length - 1].title}</strong>
                </>
              ) : null}
              . Every topic below links straight to the part that explains it.
            </p>

            <ol className="mt-5 space-y-3">
              {handoutPages.map((part, i) => {
                const partTopics = outline.filter((t) => t.part?.slug === part.slug);
                return (
                  <li
                    key={part.slug}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Part {i + 1} of {handoutPages.length}
                    </span>
                    <a
                      href={`/handout/${codeUpper}/${examType}/${part.slug}`}
                      className="mt-1 block font-medium text-blue-900 hover:text-teal-700"
                    >
                      {part.title}
                    </a>
                    {/* The COMPLETE topic list, not a truncated preview. Each
                        anchor is the section's own heading id on the part page. */}
                    {partTopics.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {partTopics.map((t) => (
                          <li key={t.slug}>
                            <a
                              className="text-sm text-slate-600 hover:text-teal-700"
                              href={`/handout/${codeUpper}/${examType}/${part.slug}#${t.slug}`}
                            >
                              {t.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>

            <a
              href={`/handout/${codeUpper}/${examType}/${handoutPages[0].slug}`}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Start reading — {handoutPages[0].title}
            </a>
          </nav>
        </>
      ) : (
        <HandoutClient
          code={codeUpper}
          examType={examType}
          initialData={handout}
        />
      )}

      {hasOtherTerm && (
        <div className="mx-auto max-w-3xl px-4 pb-6 text-sm text-slate-500">
          Also revising the {termLabel(otherTerm).toLowerCase()}?{" "}
          <a
            className="font-medium text-teal-600 hover:text-teal-700"
            href={`/handout/${codeUpper}/${otherTerm}`}
          >
            Read the {codeUpper} {termLabel(otherTerm).toLowerCase()} handout
          </a>
          .
        </div>
      )}

      {relatedWithHandouts.length > 0 && (
        <nav
          aria-label="Related VU courses"
          className="mx-auto max-w-3xl px-4 pb-12"
        >
          <h2 className="text-sm font-semibold text-blue-900">
            Related VU courses
          </h2>
          <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            {relatedWithHandouts.map((c) => (
              <li key={c.code}>
                <a
                  className="text-sm text-teal-600 hover:text-teal-700"
                  href={`/handout/${c.code.toUpperCase()}/${examType}`}
                >
                  {c.code.toUpperCase()} — {c.title} {label.toLowerCase()} handout
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* The footer is the site-wide internal link block, and this template never
          had one — measured 2026-10-31, zero <footer> tags on a live handout page.
          `Footer` is imported per page rather than living in a shared layout, and
          the two content templates both missed it, so all 436 indexable money pages
          lacked the one component that spreads links across the site. */}
      <Footer />
    </>
  );
}
