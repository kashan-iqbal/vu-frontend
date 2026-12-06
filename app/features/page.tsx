import type { Metadata } from "next";
import Link from "next/link";
import {
  Brain,
  Sparkles,
  Volume2,
  FileText,
  BarChart3,
  Target,
  CheckCircle,
  TrendingUp,
  ListChecks,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Footer from "../components/Footer";
import { tryListHandoutKeys } from "@/lib/api/handout.server";
import { tryListPastQuizKeys } from "@/lib/api/pastQuiz.server";
import { getCourseByCode } from "@/lib/courses";

export const metadata: Metadata = {
  // `absolute` drops the layout's " | ExamPrep AI" suffix. Without it this title
  // measured 66 characters on the built output — over the ~60 Google shows, and
  // a regression against the budget every other page now meets. The 14
  // characters buy "Solved VU Past Papers" instead of a brand nobody searches.
  title: { absolute: "Features — AI Quizzes, Solved VU Past Papers & Handouts" },
  description:
    "Adaptive MCQ quizzes that target your weak topics, solved VU past-paper MCQs with answers, course handouts, and per-topic performance analytics.",
  alternates: { canonical: "/features" },
};

const features = [
  {
    icon: Brain,
    title: "Adaptive MCQ Quizzes",
    description:
      "Practice with multiple-choice quizzes that adapt to you. The smart quiz pulls more questions from the topics you previously got wrong, so every attempt targets your real weak spots.",
  },
  {
    icon: Sparkles,
    title: "AI Topic Review",
    description:
      "After a quiz, get concise, AI-generated explanations for the exact topics you missed — written for quick exam revision, grounded in the questions you actually answered incorrectly.",
  },
  {
    icon: Volume2,
    title: "Listen to Explanations",
    description:
      "Prefer to revise on the go? Tap the speaker on any AI explanation to have it read aloud, so you can review while commuting or resting your eyes.",
  },
  {
    icon: CheckCircle,
    title: "Instant Feedback",
    description:
      "See correct and incorrect answers the moment you respond, with clear explanations for each question — no waiting until the end to learn from mistakes.",
  },
  {
    icon: FileText,
    title: "Course Handouts",
    description:
      "Access clean, readable course summaries and handouts for quick reference right next to your practice quizzes.",
  },
  {
    icon: ListChecks,
    title: "Solved Past Papers",
    description:
      "Browse real VU past-paper MCQs with the correct option already marked, organised by course and exam term — no sign-in needed to read them.",
  },
  {
    icon: BarChart3,
    title: "Performance Analytics",
    description:
      "Every quiz ends with a breakdown: total questions, correct vs. wrong, and the specific topics that need more work.",
  },
];

const performance = [
  {
    icon: Target,
    title: "Weak-topic detection",
    text: "We record the topics behind every wrong answer, so your weak areas are identified automatically — no manual tracking.",
  },
  {
    icon: TrendingUp,
    title: "Smarter retesting",
    text: "Your next quiz is weighted toward those weak topics, mixed with fresh questions, so you reinforce exactly what you keep missing.",
  },
  {
    icon: BarChart3,
    title: "Clear score breakdowns",
    text: "Correct, wrong, and per-topic results after each attempt make your progress measurable and your study time focused.",
  },
];

const termLabel = (t: string) => (t === "midterm" ? "midterm" : "final term");

/**
 * Measured 2026-12-06: this page carried 368 visible words while being linked
 * from the header and footer of all 1,783 indexable pages — it absorbed more
 * internal link equity than almost anything on the site and returned very little
 * of it, and it described neither of the two features that actually make up the
 * public, crawlable surface (handouts and solved past papers).
 *
 * Two deliberate choices in the rewrite:
 *
 * 1. EVERY NUMBER IS COMPUTED AT BUILD TIME from the same API listers the
 *    content routes use. Hard-coding "150+ courses" would be a claim that
 *    silently becomes false the next time the catalogue changes; these cannot
 *    drift, and if the API is unreachable the lenient listers return [] and the
 *    whole stats block is omitted rather than rendering a lie about zero.
 *
 * 2. The deep links are REAL pages chosen by size, not a hand-picked list. That
 *    gives this page somewhere to pass its equity onward, and sends it to the
 *    pages with the most content rather than whichever ones someone typed out.
 *
 * NO FAQPage STRUCTURED DATA on the questions below, on purpose: Google retired
 * FAQ rich results on 2026-05-07, so the markup earns nothing and still has to
 * be kept truthful. The questions are plain content, which is what they are.
 */
export default async function FeaturesPage() {
  // Lenient listers: this is a marketing page, so an API hiccup must drop the
  // stats block, never fail the build or publish a wrong count.
  const [handoutKeys, pastKeys] = await Promise.all([
    tryListHandoutKeys(),
    tryListPastQuizKeys(),
  ]);

  const handoutCourses = new Set(handoutKeys.map((k) => k.code.toUpperCase()));
  const pastCourses = new Set(pastKeys.map((k) => k.code.toUpperCase()));
  const totalMcqs = pastKeys.reduce((n, k) => n + (k.count ?? 0), 0);
  const allCourseCodes = new Set([...handoutCourses, ...pastCourses]);
  const hasStats = handoutKeys.length > 0 || pastKeys.length > 0;

  // The biggest past-paper pages, by real MCQ count. Deterministic: ties break
  // on code, so the prerendered HTML is stable between builds.
  const topPast = [...pastKeys]
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.code.localeCompare(b.code))
    .slice(0, 8);

  // A spread of handout courses rather than the alphabetical head, so this page
  // does not funnel all of its outbound equity into the ACC/BIF prefixes.
  const sortedHandouts = [...handoutKeys].sort(
    (a, b) => a.code.localeCompare(b.code) || a.examType.localeCompare(b.examType),
  );
  const step = Math.max(1, Math.floor(sortedHandouts.length / 8));
  const spreadHandouts = Array.from({ length: 8 }, (_, i) => sortedHandouts[i * step]).filter(
    Boolean,
  );

  const nf = new Intl.NumberFormat("en-US");

  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-950 via-blue-900 to-teal-800 py-20">
        <div className="container max-w-5xl mx-auto px-4 text-center">
          <h1 className="text-4xl lg:text-5xl font-bold text-white mb-4">
            Everything you need to ace your exams
          </h1>
          <p className="text-lg text-blue-100 max-w-2xl mx-auto">
            ExamPrep AI turns practice into progress — adaptive quizzes, AI
            explanations you can listen to, solved past papers, and analytics
            that show you exactly what to study next.
          </p>
          {hasStats && (
            <dl className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
              <div>
                <dd className="text-3xl font-bold text-white">
                  {nf.format(allCourseCodes.size)}
                </dd>
                <dt className="mt-1 text-sm text-blue-200">VU courses covered</dt>
              </div>
              <div>
                <dd className="text-3xl font-bold text-white">
                  {nf.format(totalMcqs)}
                </dd>
                <dt className="mt-1 text-sm text-blue-200">
                  solved past-paper MCQs
                </dt>
              </div>
              <div>
                <dd className="text-3xl font-bold text-white">
                  {nf.format(handoutKeys.length)}
                </dd>
                <dt className="mt-1 text-sm text-blue-200">
                  handout summaries by exam term
                </dt>
              </div>
            </dl>
          )}
        </div>
      </section>

      {/* Feature grid */}
      <section className="py-20 bg-white">
        <div className="container max-w-7xl mx-auto px-4">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="bg-white p-8 rounded-xl border border-slate-200 hover:border-teal-300 hover:shadow-lg transition-all duration-300"
                >
                  <div className="w-12 h-12 bg-teal-100 rounded-lg flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6 text-teal-600" />
                  </div>
                  <h3 className="text-xl font-bold text-blue-900 mb-2">
                    {f.title}
                  </h3>
                  <p className="text-slate-600 leading-relaxed">
                    {f.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Solved past papers */}
      {topPast.length > 0 && (
        <section className="py-20 bg-slate-50">
          <div className="container max-w-5xl mx-auto px-4">
            <h2 className="text-3xl font-bold text-blue-900">
              Solved VU past papers, free to read
            </h2>
            <p className="mt-4 text-slate-600 leading-relaxed">
              Past papers are the closest thing to seeing the exam before you sit
              it. They show you how VU phrases a question, which parts of the
              handout it keeps returning to, and how much of the paper is recall
              versus application. We have{" "}
              <strong>{nf.format(totalMcqs)} solved MCQs</strong> across{" "}
              <strong>{nf.format(pastCourses.size)} courses</strong>, split by
              midterm and final term, with the correct option marked on every
              question.
            </p>
            <p className="mt-4 text-slate-600 leading-relaxed">
              You do not need an account to read them. Work through a paper, note
              the questions you had to guess, then take an adaptive quiz on the
              same course — the quiz weights itself toward the topics behind your
              wrong answers, so the paper tells you what to practise and the quiz
              makes you practise it.
            </p>
            <h3 className="mt-10 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Our largest past-paper collections
            </h3>
            <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
              {topPast.map((k) => {
                const code = k.code.toUpperCase();
                const title = getCourseByCode(code)?.title;
                return (
                  <li key={`${code}-${k.examType}`}>
                    <Link
                      className="text-sm text-teal-600 hover:text-teal-700"
                      href={`/past-papers/${code}/${k.examType}`}
                    >
                      {title ? `${code} — ${title}` : code}{" "}
                      {termLabel(k.examType)} past papers ({nf.format(k.count ?? 0)}{" "}
                      MCQs)
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* Handouts */}
      {spreadHandouts.length > 0 && (
        <section className="py-20 bg-white">
          <div className="container max-w-5xl mx-auto px-4">
            <h2 className="text-3xl font-bold text-blue-900">
              Course handouts, built to read on a phone
            </h2>
            <p className="mt-4 text-slate-600 leading-relaxed">
              VU handouts are long. We keep{" "}
              <strong>{nf.format(handoutKeys.length)} handout summaries</strong>{" "}
              across <strong>{nf.format(handoutCourses.size)} courses</strong>,
              each one organised by exam term so the midterm page covers the
              first half of the syllabus and the final term page covers the
              second. Longer handouts are split into lecture-sized parts, because
              a single page carrying an entire course was taking too long to load
              on mobile data — each part now opens on its own and the term page
              acts as the contents list.
            </p>
            <p className="mt-4 text-slate-600 leading-relaxed">
              Every handout page also links straight to the matching past papers
              for the same course and term, so you can move between reading the
              material and testing yourself on it without going back to search.
            </p>
            <h3 className="mt-10 text-sm font-semibold uppercase tracking-wide text-slate-500">
              A sample from across the catalogue
            </h3>
            <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
              {spreadHandouts.map((k) => {
                const code = k.code.toUpperCase();
                const title = getCourseByCode(code)?.title;
                return (
                  <li key={`${code}-${k.examType}`}>
                    <Link
                      className="text-sm text-teal-600 hover:text-teal-700"
                      href={`/handout/${code}/${k.examType}`}
                    >
                      {title ? `${code} — ${title}` : code}{" "}
                      {termLabel(k.examType)} handout
                    </Link>
                  </li>
                );
              })}
            </ul>
            <p className="mt-6 text-sm text-slate-500">
              <Link
                className="font-medium text-teal-600 hover:text-teal-700"
                href="/courses"
              >
                Browse all {nf.format(allCourseCodes.size)} VU courses
              </Link>
            </p>
          </div>
        </section>
      )}

      {/* Student performance */}
      <section className="py-20 bg-slate-50">
        <div className="container max-w-7xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-blue-900 mb-4">
              Built around your performance
            </h2>
            <p className="text-xl text-slate-600 max-w-2xl mx-auto">
              ExamPrep AI doesn&apos;t just test you — it learns where you
              struggle and helps you close the gap before exam day.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {performance.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  className="bg-white p-8 rounded-xl border border-slate-200"
                >
                  <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6 text-blue-900" />
                  </div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">
                    {p.title}
                  </h3>
                  <p className="text-slate-600 leading-relaxed">{p.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Common questions — plain content, no FAQPage markup (see the note above) */}
      <section className="py-20 bg-white">
        <div className="container max-w-3xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-blue-900">Common questions</h2>

          <h3 className="mt-8 text-lg font-semibold text-blue-900">
            Is ExamPrep AI affiliated with Virtual University?
          </h3>
          <p className="mt-2 text-slate-600 leading-relaxed">
            No. This is an independent study tool built by a student, for
            students. It is not endorsed by, affiliated with, or operated by the
            Virtual University of Pakistan, and nothing here is an official
            source for marks, schedules or results — always check VULMS for
            those.
          </p>

          <h3 className="mt-8 text-lg font-semibold text-blue-900">
            Do the handouts and past papers cost anything?
          </h3>
          <p className="mt-2 text-slate-600 leading-relaxed">
            No, and you do not need an account to read them. Handout summaries
            and solved past-paper MCQs are open pages. An account is only needed
            for the parts that have to remember you: adaptive quizzes, weak-topic
            tracking and your score history.
          </p>

          <h3 className="mt-8 text-lg font-semibold text-blue-900">
            Which courses are covered?
          </h3>
          <p className="mt-2 text-slate-600 leading-relaxed">
            {hasStats ? (
              <>
                {nf.format(allCourseCodes.size)} VU course codes at the moment —{" "}
                {nf.format(handoutCourses.size)} with handout summaries and{" "}
                {nf.format(pastCourses.size)} with solved past papers. Coverage
                is uneven on purpose: a course only gets a page once there is real
                material behind it, because an empty page helps nobody.{" "}
              </>
            ) : (
              <>
                Coverage is uneven on purpose: a course only gets a page once
                there is real material behind it, because an empty page helps
                nobody.{" "}
              </>
            )}
            <Link
              className="font-medium text-teal-600 hover:text-teal-700"
              href="/courses"
            >
              The course directory
            </Link>{" "}
            is the full list, and{" "}
            <Link
              className="font-medium text-teal-600 hover:text-teal-700"
              href="/contribute"
            >
              you can send us a handout PDF
            </Link>{" "}
            for a course that is missing.
          </p>

          <h3 className="mt-8 text-lg font-semibold text-blue-900">
            Are the answers on the past papers correct?
          </h3>
          <p className="mt-2 text-slate-600 leading-relaxed">
            They are the answers recorded with each question in our collection,
            and we show them openly rather than hiding them behind a quiz so you
            can judge them yourself. Treat them as practice material, not as an
            answer key: if one looks wrong, trust your handout over us.
          </p>

          <h3 className="mt-8 text-lg font-semibold text-blue-900">
            How should I use this in the last week before an exam?
          </h3>
          <p className="mt-2 text-slate-600 leading-relaxed">
            Read the handout summary for the term you are sitting, then work the
            past paper for that same course and term and mark every question you
            guessed. Those topics are your revision list. There is a longer
            version of this on{" "}
            <Link
              className="font-medium text-teal-600 hover:text-teal-700"
              href="/blog/vu-last-3-days-crash-study-plan"
            >
              the three-day crash plan
            </Link>
            , and more study guides on{" "}
            <Link
              className="font-medium text-teal-600 hover:text-teal-700"
              href="/blog"
            >
              the blog
            </Link>
            .
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-gradient-to-r from-blue-900 to-blue-800">
        <div className="container max-w-7xl mx-auto px-4 text-center">
          <h2 className="text-4xl font-bold text-white mb-4">
            Start practicing smarter today
          </h2>
          <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
            Pick a course, take a quiz, and let ExamPrep AI guide your revision.
          </p>
          <Link href="/courses">
            <Button className="bg-teal-500 hover:bg-teal-600 text-white px-8 py-3 rounded-lg font-semibold text-lg">
              Explore Courses
            </Button>
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
