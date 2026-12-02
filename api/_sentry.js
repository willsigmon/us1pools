import * as Sentry from "@sentry/node";

const IGNORE_ERRORS = [
  "ResizeObserver loop limit exceeded",
  "ResizeObserver loop completed with undelivered notifications",
  "Non-Error promise rejection captured",
  /^Script error\.?$/,
  /Hydration failed because/,
  /There was an error while hydrating/,
  /Text content does not match server-rendered HTML/,
  /Minified React error #(418|423|425)/,
  /AbortError/,
];

let initialized = false;
let enabled = false;

function initSentry() {
  if (initialized) {
    return enabled;
  }

  initialized = true;
  const dsn = process.env.SENTRY_DSN;
  enabled = Boolean(dsn);

  Sentry.init({
    dsn: dsn || undefined,
    enabled,
    environment: process.env.VERCEL_ENV || "development",
    release: process.env.VERCEL_GIT_COMMIT_SHA || undefined,
    sampleRate: 1.0,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
    initialScope: {
      tags: {
        client: "us1-pools",
        tier: "2",
      },
    },
    ignoreErrors: IGNORE_ERRORS,
  });

  return enabled;
}

export async function captureApiError(error, context = {}) {
  if (!initSentry()) {
    return;
  }

  Sentry.captureException(error, context);
  await Sentry.flush(2000);
}
