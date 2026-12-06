import type { Metadata } from "next";
import { Suspense } from "react";
import ContributeClient from "../components/ContributeClient";

// PUBLIC but NOT INDEXABLE. It lives outside the (other) group so it carries
// neither the AuthGuard nor that group's blanket noindex — anyone can contribute
// a PDF without an account, and the page is linked from /features and /courses.
//
// `index: false` is set here on its own merits: measured 2026-12-06 on the built
// output, this page renders 21 visible words — the thinnest real page on the
// site by a wide margin, because it is a form and the form is a client
// component. It will never rank for anything, and an indexable 21-word page is
// exactly the thin result that costs crawl budget and template reputation. It
// was also already absent from sitemap.ts, so this makes the two signals agree.
//
// `follow: true`: the links out of it are still worth crawling.
export const metadata: Metadata = {
  title: "Contribute Course PDFs — Help VU Students",
  description:
    "Share a handout or notes PDF for a VU course and help other students prepare. No account needed — just your name, mobile number and the PDF.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/contribute" },
};

export default function Page() {
  // useSearchParams (for ?code=) requires a Suspense boundary on a static route.
  return (
    <Suspense>
      <ContributeClient />
    </Suspense>
  );
}
