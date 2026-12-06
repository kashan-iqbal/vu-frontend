import type { NextConfig } from "next";
import { goneRedirects } from "./app/data/goneUrls";

/** Throw from an expression position, so a bad config fails with a real message. */
function raise(message: string): never {
  throw new Error(message);
}

/**
 * Security headers applied to every route. CSP is intentionally deferred to
 * avoid breaking the Google OAuth flow; the remaining headers are safe and
 * improve the Lighthouse "Best Practices" score. X-Frame-Options is SAMEORIGIN
 * (not DENY) so any same-origin auth framing keeps working.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  // Do not advertise the framework in the X-Powered-By header.
  poweredByHeader: false,
  // Gzip/Brotli-compatible response compression.
  compress: true,
  // PostHog ingestion paths end with a slash; without this Next strips it
  // and the rewrite below never matches.
  skipTrailingSlashRedirect: true,
  images: {
    // Serve modern formats where the browser supports them.
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "d2xsxph8kpxj0f.cloudfront.net",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  // Reverse-proxy PostHog ingestion through our own domain (api_host: "/ingest"
  // in instrumentation-client.ts) so browser/content-blocker lists that target
  // posthog.com / i.posthog.com don't silently drop analytics in production.
  // Order matters: the specific static/array paths must come before the
  // catch-all, since Next evaluates rewrites in order.
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/array/:path*",
        destination: "https://us-assets.i.posthog.com/array/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
    ];
  },
  // Consolidate www → non-www so both don't compete in search. Runs only if www
  // requests actually reach the Next app; harmless no-op if the host/CDN already
  // redirects. http → https is handled at the hosting/CDN layer.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.vuexamprep.com" }],
        destination: "https://vuexamprep.com/:path*",
        permanent: true,
      },
      // ── Trailing-slash duplicates ──
      //
      // Measured on production 2026-12-06: /courses AND /courses/ both returned
      // 200 with no redirect, as did /handout/CS201/finalterm/. Every indexable
      // URL had a slashed twin.
      //
      // CAUSE: `skipTrailingSlashRedirect: true` above. It is there because
      // PostHog's ingestion paths end in a slash and Next would otherwise strip
      // it before the /ingest rewrite could match — but it also switched off
      // Next's normal trailing-slash normalisation for the whole site.
      //
      // So the redirect is restored explicitly, with /ingest carved out. The
      // negative lookahead is load-bearing: `redirects()` runs BEFORE
      // `rewrites()`, so without it this rule would strip the slash PostHog
      // needs and silently break analytics — the exact thing
      // skipTrailingSlashRedirect was added to prevent.
      //
      // Done here rather than in middleware.ts on purpose: this resolves at the
      // routing layer, so no page pays for an edge hop (see the scoping note on
      // middleware's matcher).
      //
      // Low severity on its own — every page self-canonicals to the unslashed
      // form, so Google was already picking correctly. This stops it being a
      // judgement call.
      {
        source: "/:path((?!ingest$|ingest/).+)/",
        destination: "/:path",
        permanent: true,
      },
      // 73 handout URLs that earned Google impressions and then started returning a
      // hard 404 when the backend stopped serving their content. A 301 moves what
      // ranking equity remains to the nearest live page instead of discarding it.
      // See app/data/goneUrls.ts for how the list was measured and mapped.
      //
      // Guarded because next.config.ts is COMPILED AND EXECUTED before Next runs
      // its TypeScript check — so a bad import here never reaches the type
      // checker. It surfaces instead as a runtime
      // "Cannot read properties of undefined (reading 'map')" at
      // next.config.compiled.js, which names neither the file nor the symbol.
      // (This happened on 2026-11-01: the export had been renamed to
      // `geRedirects`.) Fail with the real reason instead.
      ...(Array.isArray(goneRedirects)
        ? goneRedirects
        : raise(
            "goneRedirects is not exported as an array from app/data/goneUrls.ts",
          )
      ).map(({ from, to }) => ({
        source: from,
        destination: to,
        permanent: true,
      })),
    ];
  },
};

export default nextConfig;
