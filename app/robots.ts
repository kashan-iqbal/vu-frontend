import type { MetadataRoute } from "next";
import { siteConfig } from "./lib/seo/site";

/**
 * Dynamic robots.txt.
 *
 * Public marketing + blog pages are crawlable. Authenticated, user-specific
 * app routes (course, quiz, handout, topic-review, past-mcqs) and the auth pages
 * are disallowed — they are gated behind AuthGuard, carry no unique indexable
 * content, and should not appear in search.
 *
 * `/ai-chat/` and `/Short-video/` stay listed although both routes are now
 * unrouted (their folders are `_`-prefixed, so Next does not serve them). Google
 * has already discovered those URLs; keeping the disallow stops it re-crawling
 * them only to find 404s. Drop these two lines once Search Console shows them
 * gone, or when either feature actually ships.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          // `/course` (singular) is the AUTHED app screen and must stay blocked —
          // but robots.txt matching is PREFIX-based, so a bare "/course" also
          // blocked **/courses**, the public directory that is the only crawl
          // path into all 436 handout and past-paper pages.
          //
          // Measured 2026-11-15: Lighthouse reported /courses as "Page is blocked
          // from indexing" (SEO score 66 vs 100 everywhere else) and Search
          // Console still called it "URL is unknown to Google" after TWO sitemap
          // fetches. The entire orphan fix was inert because of this one line.
          //
          // `$` anchors the match to the end of the URL, and the explicit "/course/"
          // covers /course/<id>. Both are Google-supported. Do not collapse these
          // back into a bare "/course".
          "/course$",
          "/course/",
          "/quiz/",
          "/topic-review/",
          "/ai-chat/",
          "/past-mcqs/",
          "/Short-video/",
          "/login",
          "/signup",
          "/forgot-password",
        ],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
