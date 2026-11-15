import posthog from "posthog-js";

// Routed through /ingest (see next.config.ts rewrites) so ad blockers that
// target posthog.com/i.posthog.com don't drop analytics traffic in production.
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

if (key) {
  posthog.init(key, {
    api_host: "/ingest",
    ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    defaults: "2026-08-30",
    capture_exceptions: true,
  });
} else if (process.env.NODE_ENV === "development") {
  console.warn(
    "[posthog] NEXT_PUBLIC_POSTHOG_KEY is not set — analytics disabled.",
  );
}
