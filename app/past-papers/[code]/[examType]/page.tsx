import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import Footer from "@/components/Footer";
import { getCourseByCode, getRelatedCourses } from "@/lib/courses";
import {
  EXAM_TYPES,
  getPastMcqs,
  isExamType,
  listPastQuizKeys,
  type ExamTypeValue,
} from "@/lib/api/pastQuiz.server";
import { siteConfig, absoluteUrl } from "@/lib/seo/site";
import { canonicalCourseCode } from "@/lib/courseCode";
import { tryListHandoutKeys } from "@/lib/api/handout.server";
import { composeTitle, clampDescription } from "@/lib/seo/text";
import { pickRelatedCodes } from "@/lib/seo/relatedLinks";

// Cap rendered questions so very large courses don't ship an enormous document
// (hurts LCP); the rest live in the interactive practice. SEO value is well
// served by a large, real sample.
const MAX_RENDERED = 120;
const LETTERS = ["A", "B", "C", "D"];

const termLabel = (t: ExamTypeValue) =>
  t === "midterm" ? "Midterm" : "Final Term";

/**
 * See the twin comment in app/handout/[code]/[examType]/page.tsx. `notFound()`
 * renders with HTTP 200 here too, so only the codes below are valid URLs and
 * everything else gets a real 404 from the routing layer.
 *
 * TRADE-OFF: newly-imported past papers need a rebuild (Vercel Deploy Hook), since
 * `generateStaticParams` runs only at build time. Safe only because
 * `listPastQuizKeys()` now throws instead of returning [] when the API is down.
 */
export const dynamicParams = false;

export async function generateStaticParams() {
  const keys = await listPastQuizKeys();
  return keys.map((k) => ({ code: k.code, examType: k.examType }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string; examType: string }>;
}): Promise<Metadata> {
  const { code, examType } = await params;
  const codeUpper = canonicalCourseCode(code);

  // Self-referential canonical on EVERY branch, including the not-found ones — they
  // used to fall through to the root layout's `canonical: "/"` and claim to be the
  // homepage.
  const canonical = `/past-papers/${codeUpper}/${examType}`;
  const notFoundMeta: Metadata = {
    title: "Past papers not found",
    robots: { index: false, follow: false },
    alternates: { canonical },
  };

  if (!isExamType(examType)) return notFoundMeta;

  const mcqs = await getPastMcqs(codeUpper, examType);
  if (mcqs.length === 0) return notFoundMeta;

  const label = termLabel(examType);
  const course = getCourseByCode(codeUpper);

  // 60/155-char SERP budgets — see app/lib/seo/text.ts for the measurements.
  // The real MCQ count leads the description: it is the one number that makes
  // this snippet more clickable than the nine results around it.
  const title = composeTitle(`${codeUpper} ${label} Past Papers`, course?.title);
  const subject = course ? ` (${course.title})` : "";
  const description = clampDescription(
    `${mcqs.length} solved ${codeUpper}${subject} ${label.toLowerCase()} past paper MCQs with the correct answer marked. Free VU practice, independent study tool.`,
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

  const mcqs = await getPastMcqs(codeUpper, examType);
  if (mcqs.length === 0) return notFound();

  const label = termLabel(examType);
  const course = getCourseByCode(codeUpper);
  const name = course ? `${codeUpper} — ${course.title}` : `${codeUpper} Past Papers`;
  const canonical = absoluteUrl(`/past-papers/${codeUpper}/${examType}`);
  const shown = mcqs.slice(0, MAX_RENDERED);
  const otherTerm = EXAM_TYPES.find((t) => t !== examType) as ExamTypeValue;

  // This page used to link to the handout UNCONDITIONALLY, while the handout page
  // guarded its link back. For a course with MCQs but no handout that was a link
  // into notFound() — and now that unknown codes 404 for real, a broken link.
  // Lenient lister: a missing list hides the link, it never breaks the page.
  const handoutKeys = await tryListHandoutKeys();
  const hasHandout =
    handoutKeys.length === 0 ||
    handoutKeys.some(
      (k) => k.code.toUpperCase() === codeUpper && k.examType === examType,
    );

  // Only link related courses that actually have past papers for this term —
  // getRelatedCourses() comes from the static catalogue, not the MCQ list.
  const pastKeys = await listPastQuizKeys();

  // Real last-modified date (newest MCQ in this pair), now exposed by the backend
  // aggregate. Answer engines weigh freshness heavily on exam material.
  const pageUpdatedAt = pastKeys.find(
    (k) => k.code.toUpperCase() === codeUpper && k.examType === examType,
  )?.updatedAt;

  const existingPast = new Set(
    pastKeys.map((k) => `${k.code.toUpperCase()}/${k.examType}`),
  );

  // ── OUTGOING LINKS: these pages used to be crawl dead-ends ──
  //
  // Measured on the built output 2026-12-06, outgoing links in the page BODY
  // (excluding the 18 header/footer links every page carries):
  //
  //   /past-papers/ACC301/finalterm   0
  //   /past-papers/CS201/finalterm    3
  //   /past-papers/ENG301/midterm     5
  //
  // The old line was `getRelatedCourses(codeUpper, 6)` filtered to the codes
  // with papers for this term, which collapses to zero whenever the course is
  // absent from the static catalogue (ACC301 is one of 24 such codes) or none of
  // its subject siblings has papers for this exact term. See lib/seo/relatedLinks
  // for the cascade that replaces it — it is driven by the keys that EXIST, so it
  // cannot emit a link into a 404 and cannot come back empty.
  //
  // `getRelatedCourses` is still the FIRST tier; asking it for a wide slice makes
  // it a candidate pool rather than the final answer.
  const subjectSiblings = getRelatedCourses(codeUpper, 40).map((c) =>
    c.code.toUpperCase(),
  );
  const relatedCodes = pickRelatedCodes({
    code: codeUpper,
    examType,
    keys: pastKeys,
    subjectSiblings,
    limit: 10,
  });

  // The same course's OTHER exam type. The handout template has always linked
  // this; the past-paper template never did, even though it is the single most
  // relevant next page for a student already revising this course.
  const hasOtherTermPapers = existingPast.has(`${codeUpper}/${otherTerm}`);

  // ── Quiz / Question structured data (AEO + Google practice problems) ──
  //
  // These pages render solved MCQs with the correct option marked visually, which
  // a machine cannot read. Measured 2026-11-10: the only schema here was
  // BreadcrumbList + Organization + WebSite — nothing declared that the page
  // CONTAINS answers.
  //
  // That is the gap behind the single biggest missed opportunity in the Search
  // Console data: the highest-impression non-brand query on the whole site is raw
  // MCQ text ("evaluate the double integral ∫₀¹ ∫₀² 1 dy dx…", 123 impressions,
  // 0 clicks, position 9.2). Students ask exact question text of Google AND of
  // ChatGPT/Perplexity. The answer is on the page; nothing says so.
  //
  // `Quiz` with `hasPart: [Question]` is what Google's education practice-problem
  // results read, and what answer engines parse for `acceptedAnswer`. This is NOT
  // the retired FAQPage markup (SEO_CONTEXT.md Part 15) — that was deprecated for
  // FAQ rich results on 2026-05-07; Quiz/Question for education is current.
  //
  // Only the questions actually RENDERED are described. Marking up content that
  // is not on the page is a structured-data violation.
  const quizLd = {
    "@context": "https://schema.org",
    "@type": "Quiz",
    name: `${codeUpper} ${label} Past Paper MCQs`,
    about: {
      "@type": "Course",
      name: course ? `${codeUpper} — ${course.title}` : codeUpper,
      courseCode: codeUpper,
    },
    educationalLevel: "university",
    inLanguage: "en",
    url: canonical,
    numberOfQuestions: shown.length,
    hasPart: shown.map((m) => ({
      "@type": "Question",
      eduQuestionType: "Multiple choice",
      name: m.question,
      text: m.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: m.options[m.correctAnswer] ?? "",
      },
      // Every wrong option, so the full MCQ is machine-readable rather than just
      // the key. Without these an engine cannot tell it was a choice question.
      suggestedAnswer: m.options
        .map((opt, i) =>
          i === m.correctAnswer
            ? null
            : { "@type": "Answer" as const, text: opt },
        )
        .filter((a): a is { "@type": "Answer"; text: string } => a !== null),
    })),
    ...(pageUpdatedAt ? { dateModified: pageUpdatedAt } : {}),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      ...(hasHandout
        ? [
            {
              "@type": "ListItem",
              position: 2,
              name: `${codeUpper} Handouts`,
              item: absoluteUrl(`/handout/${codeUpper}/${examType}`),
            },
          ]
        : []),
      {
        "@type": "ListItem",
        position: hasHandout ? 3 : 2,
        name: `${codeUpper} ${label} Past Papers`,
        item: canonical,
      },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbLd} />
      <JsonLd data={quizLd} />
      <div className="mx-auto max-w-3xl px-4 pt-10">
        <p className="text-sm font-medium text-teal-600">VU {label} Past Papers</p>
        <h1 className="mt-1 text-2xl font-bold text-blue-900 sm:text-3xl">
          {name} — {label} Past Papers &amp; Solved MCQs
        </h1>
        <p className="mt-3 text-slate-600">
          {mcqs.length} solved {label.toLowerCase()} past paper MCQs for
          {course ? ` ${codeUpper} (${course.title})` : ` ${codeUpper}`} at Virtual
          University, each with the correct answer marked. Use them to learn the VU
          question style and test your recall. An independent study tool — not
          affiliated with VU.
        </p>
        {hasHandout && (
          <p className="mt-3 text-sm text-slate-500">
            Prefer a summary first?{" "}
            <a
              className="font-medium text-teal-600 hover:text-teal-700"
              href={`/handout/${codeUpper}/${examType}`}
            >
              Read the {codeUpper} {label.toLowerCase()} handout
            </a>
            .
          </p>
        )}
        {hasOtherTermPapers && (
          <p className="mt-2 text-sm text-slate-500">
            Also sitting the {termLabel(otherTerm).toLowerCase()}?{" "}
            <a
              className="font-medium text-teal-600 hover:text-teal-700"
              href={`/past-papers/${codeUpper}/${otherTerm}`}
            >
              Practise the {codeUpper} {termLabel(otherTerm).toLowerCase()} past
              paper MCQs
            </a>
            .
          </p>
        )}
      </div>

      <ol className="mx-auto mt-8 max-w-3xl space-y-6 px-4 pb-6">
        {shown.map((m, i) => (
          <li key={m._id ?? `${m.id}-${i}`} className="rounded-lg border border-slate-200 p-5">
            <p className="font-medium text-slate-900">
              <span className="text-slate-400">Q{i + 1}.</span> {m.question}
            </p>
            <ul className="mt-3 space-y-1.5">
              {m.options.map((opt, oi) => {
                const correct = oi === m.correctAnswer;
                return (
                  <li
                    key={oi}
                    className={
                      correct
                        ? "rounded-md bg-teal-50 px-3 py-1.5 text-sm font-medium text-teal-800"
                        : "px-3 py-1.5 text-sm text-slate-600"
                    }
                  >
                    <span className="mr-2 font-semibold text-slate-400">
                      {LETTERS[oi] ?? oi + 1}.
                    </span>
                    {opt}
                    {correct && <span className="ml-2 text-xs font-semibold text-teal-600">✓ Correct</span>}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>

      {mcqs.length > MAX_RENDERED && (
        <p className="mx-auto max-w-3xl px-4 pb-6 text-sm text-slate-500">
          Showing the first {MAX_RENDERED} of {mcqs.length} MCQs.
        </p>
      )}

      {relatedCodes.length > 0 && (
        <nav
          aria-label="More VU past papers"
          className="mx-auto max-w-3xl px-4 pb-12"
        >
          {/* "More" rather than "Related": the cascade's third tier is a
              deterministic top-up across the whole catalogue, so calling every
              entry topically related would overstate it. */}
          <h2 className="text-sm font-semibold text-blue-900">
            More VU {label.toLowerCase()} past papers
          </h2>
          <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            {relatedCodes.map((c) => {
              // The catalogue knows only 289 of the codes; the rest link by code
              // alone rather than printing a placeholder name.
              const title = getCourseByCode(c)?.title;
              return (
                <li key={c}>
                  <a
                    className="text-sm text-teal-600 hover:text-teal-700"
                    href={`/past-papers/${c}/${examType}`}
                  >
                    {title ? `${c} — ${title}` : c} {label.toLowerCase()} past
                    papers
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* Site-wide internal link block. See the matching note on the handout
          template: neither content template rendered a footer, which is why every
          indexable money page was orphaned. */}
      <Footer />
    </>
  );
}
