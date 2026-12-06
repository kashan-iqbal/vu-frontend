import type { Metadata } from "next";
import { Suspense } from "react";
import ContributeClient from "../components/ContributeClient";

// Public and indexable: this page lives outside the (other) group precisely so
// it carries neither the AuthGuard nor that group's robots:noindex — anyone can
// contribute a PDF without an account.
export const metadata: Metadata = {
  title: "Contribute Course PDFs — Help VU Students",
  description:
    "Share a handout or notes PDF for a VU course and help other students prepare. No account needed — just your name, mobile number and the PDF.",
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
