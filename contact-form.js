(() => {
  "use strict";

  const contactForm = document.getElementById("contactForm");
  if (!contactForm) return;

  const turnstileSlot = contactForm.querySelector("[data-turnstile-slot]");
  const turnstileSiteKey = window.US1_TURNSTILE_SITE_KEY || (turnstileSlot && turnstileSlot.getAttribute("data-sitekey")) || "";
  let turnstileToken = "";
  let turnstileWidgetId = null;

  if (turnstileSlot && turnstileSiteKey) {
    const renderTurnstile = () => {
      if (!window.turnstile || turnstileWidgetId !== null) return;
      turnstileWidgetId = window.turnstile.render(turnstileSlot, {
        sitekey: turnstileSiteKey,
        theme: "light",
        callback: (token) => {
          turnstileToken = token;
        },
        "expired-callback": () => {
          turnstileToken = "";
        },
      });
    };
    if (window.turnstile) {
      renderTurnstile();
    } else if (!document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/"]')) {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.defer = true;
      s.onload = renderTurnstile;
      document.head.appendChild(s);
    }
  }

  const resetTurnstile = () => {
    if (window.turnstile && turnstileWidgetId !== null) {
      window.turnstile.reset(turnstileWidgetId);
      turnstileToken = "";
    }
  };

  const readResponsePayload = async (response) => {
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      return response.json();
    }

    const text = await response.text();
    return { error: text.trim() };
  };

  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById("submitBtn");
    const formStatus = document.getElementById("formStatus");
    const data = Object.fromEntries(new FormData(contactForm).entries());
    if (turnstileToken) data.turnstileToken = turnstileToken;

    submitBtn.disabled = true;
    submitBtn.setAttribute("aria-busy", "true");
    submitBtn.textContent = "Sending...";
    formStatus.hidden = true;

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await readResponsePayload(response);
      if (response.ok) {
        formStatus.className = "form-status success";
        formStatus.setAttribute("role", "status");
        formStatus.textContent = result.message || "Thank you! We'll be in touch soon.";
        formStatus.hidden = false;
        contactForm.reset();
        resetTurnstile();
      } else {
        throw new Error(result.error || "Something went wrong");
      }
    } catch (err) {
      resetTurnstile();
      formStatus.className = "form-status error";
      formStatus.setAttribute("role", "alert");
      formStatus.textContent = err.message || "Failed to send. Please call us at (919) 441-0033.";
      formStatus.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.removeAttribute("aria-busy");
      submitBtn.textContent = "Get a Free Quote";
    }
  });
})();
