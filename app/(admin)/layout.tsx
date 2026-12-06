import type { Metadata } from "next";

/**
 * Keeps the admin console out of the index.
 *
 * Measured on the built output 2026-12-06: all eight admin routes (/admin,
 * /admin/users, /admin/handouts, /admin/contributions, /admin/feedback and the
 * three /admin/mcqs/* screens) shipped `index, follow`, set no metadata of their
 * own, and therefore inherited the ROOT layout's `alternates: { canonical: "/" }`
 * — so eight internal tool pages were telling Google they were duplicates of the
 * homepage. That is the same mechanism that consolidated ~180 real pages away in
 * August 2026; see the note in app/handout/[code]/[examType]/page.tsx.
 *
 * `(admin)/admin/layout.tsx` is a client component and cannot export metadata,
 * which is why this sits at the route-group level instead: it renders nothing,
 * it exists only to own the metadata for everything beneath it.
 *
 * `follow: false` as well as `index: false`, because there is nothing behind the
 * admin auth wall that Google should be discovering links to.
 *
 * DELIBERATELY NOT added to robots.txt. A `Disallow: /admin` would stop Googlebot
 * fetching these pages at all, so it could never SEE this noindex, and anything
 * already indexed would sit there indefinitely. noindex first; a robots.txt rule
 * is only safe once the pages have dropped out.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AdminGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
