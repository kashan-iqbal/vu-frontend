import type { Metadata } from "next";
import GdbHelpClient from "@/components/GdbHelpClient";

// Personalised, credit-metered tool — keep it out of search indexes (the (other)
// layout already sets noindex, restated here for clarity).
export const metadata: Metadata = {
  title: "GDB & Assignment Help",
  // noindex stays: this is a credit-metered tool, not content. Two changes:
  //
  // 1. SELF-CANONICAL. Without it this page inherited the root layout default
  //    alternates.canonical = "/" and told Google it was a duplicate of the
  //    homepage. It sits in the primary nav, so that signal was emitted from
  //    every page on the site. Same consolidation pattern that wiped ~180 URLs
  //    in 2026-08 (see app/handout/[code]/[examType]/page.tsx).
  // 2. follow: true. A nofollow here threw away the crawl signal on the nav
  //    links this page carries. noindex keeps it out of the index on its own.
  robots: { index: false, follow: true },
  alternates: { canonical: "/gdb-help" },
};

export default function Page() {
  return <GdbHelpClient />;
}
