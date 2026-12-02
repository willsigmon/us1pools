(function () {
  var PRODUCTION_HOSTS = {
    "us1pools.com": true,
    "www.us1pools.com": true,
  };

  var BOT_UA_PATTERN =
    /bot|crawler|spider|crawling|headlesschrome|lighthouse|pagespeed|prerender/i;

  function getEnvironment(hostname) {
    if (PRODUCTION_HOSTS[hostname]) {
      return "production";
    }
    if (hostname && hostname.endsWith(".vercel.app")) {
      return "preview";
    }
    return "development";
  }

  function isLocalHost(hostname) {
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      (hostname && hostname.endsWith(".local"))
    );
  }

  window.sentryOnLoad = function () {
    if (!window.Sentry || typeof window.Sentry.init !== "function") {
      return;
    }

    var hostname = window.location ? window.location.hostname : "";

    window.Sentry.init({
      environment: getEnvironment(hostname),
      sampleRate: 1.0,
      tracesSampleRate: 0.1,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,
      sendDefaultPii: false,
      initialScope: {
        tags: {
          client: "us1-pools",
          tier: "2",
        },
      },
      ignoreErrors: [
        "ResizeObserver loop limit exceeded",
        "ResizeObserver loop completed with undelivered notifications",
        "Non-Error promise rejection captured",
        /^Script error\.?$/,
        /Hydration failed because/,
        /There was an error while hydrating/,
        /Text content does not match server-rendered HTML/,
        /Minified React error #(418|423|425)/,
        /AbortError/,
      ],
      denyUrls: [
        /extensions\//i,
        /^chrome(-extension)?:\/\//i,
        /^moz-extension:\/\//i,
        /^safari(-web)?-extension:\/\//i,
        /googletagmanager\.com/i,
        /connect\.facebook\.net/i,
        /static\.cloudflareinsights\.com/i,
      ],
      beforeSend: function (event) {
        var host = window.location ? window.location.hostname : "";
        if (isLocalHost(host)) {
          return null;
        }
        var ua = window.navigator ? window.navigator.userAgent || "" : "";
        if (BOT_UA_PATTERN.test(ua)) {
          return null;
        }
        return event;
      },
    });
  };
})();
