/* ==========================================================================
   US-1 Pools — Core Interactive Script
   Zero forced-reflow scroll listeners, zero emojis, Lite YouTube facades,
   seasonal hours, accessible navigation, and optional AI assistant drawer.
   ========================================================================== */

(() => {
  "use strict";

  document.documentElement.classList.add("reveal-ready");
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── Lazy WebMCP Loader ────────────────────────────────── */
  let webmcpLoaded = false;
  const loadWebMCP = () => {
    if (webmcpLoaded) return;
    webmcpLoaded = true;
    const s = document.createElement("script");
    s.src = "/webmcp-agent.js";
    s.defer = true;
    document.head.appendChild(s);
  };
  if (typeof navigator !== "undefined" && navigator.modelContext) {
    loadWebMCP();
  }

  /* ── Navigation & Dropdowns ────────────────────────────── */
  const navToggle = document.querySelector(".nav-toggle");
  const navLinks = document.querySelector(".nav-links");
  const dropdownToggles = document.querySelectorAll(".dropdown-toggle");

  const closeNavMenus = () => {
    navLinks?.classList.remove("open");
    navToggle?.setAttribute("aria-expanded", "false");
    dropdownToggles.forEach((btn) => {
      btn.setAttribute("aria-expanded", "false");
      btn.closest(".nav-dropdown")?.classList.remove("open");
    });
  };

  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });
    navLinks.addEventListener("click", (e) => {
      if (e.target.closest("a") && navLinks.classList.contains("open")) {
        closeNavMenus();
      }
    });
  }

  dropdownToggles.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const wrapper = btn.closest(".nav-dropdown");
      const isOpen = wrapper ? wrapper.classList.toggle("open") : false;
      btn.setAttribute("aria-expanded", String(isOpen));
    });
  });

  document.addEventListener("click", (e) => {
    if (!navLinks || !navToggle) return;
    if (!navLinks.contains(e.target) && !navToggle.contains(e.target)) {
      closeNavMenus();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeNavMenus();
  });

  /* ── Active Page Highlight ─────────────────────────────── */
  const currentPage = document.body.dataset.page;
  if (currentPage) {
    document.querySelectorAll(`[data-page-link="${currentPage}"]`).forEach((link) => {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    });
  }

  /* ── rAF-Throttled Scroll Progress & Header State ──────── */
  const progressBar = document.createElement("div");
  progressBar.className = "scroll-progress";
  progressBar.setAttribute("aria-hidden", "true");
  document.body.prepend(progressBar);

  const header = document.querySelector(".site-header");
  let maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  let rafScheduled = false;

  const measureScroll = () => {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  };

  const applyScroll = () => {
    rafScheduled = false;
    const y = window.scrollY;
    const progress = Math.min(Math.max(y / maxScroll, 0), 1);
    progressBar.style.transform = `scaleX(${progress})`;
    if (header) {
      header.classList.toggle("scrolled", y > 24);
    }
    document.body.classList.toggle("scrolled-past-fold", y > 220);
  };

  const onScroll = () => {
    if (!rafScheduled) {
      rafScheduled = true;
      window.requestAnimationFrame(applyScroll);
    }
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", measureScroll, { passive: true });
  window.addEventListener("load", () => {
    measureScroll();
    applyScroll();
  }, { once: true });
  applyScroll();

  /* ── Lightweight Haptic Feedback ───────────────────────── */
  const HAPTIC_PATTERNS = {
    light: [8],
    medium: [14],
    success: [8, 30, 12],
    nudge: [6, 20, 6],
    error: [12, 40, 12, 40, 12],
  };

  window.__us1HapticsInitialized = true;
  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-haptic]");
    if (!target || !navigator.vibrate) return;
    const pattern = HAPTIC_PATTERNS[target.getAttribute("data-haptic") || "light"] || HAPTIC_PATTERNS.light;
    navigator.vibrate(pattern);
  });

  /* ── Scroll Reveal Observer ────────────────────────────── */
  document.querySelectorAll("[data-stagger]").forEach((parent) => {
    Array.from(parent.children).forEach((child, i) => {
      child.classList.add("reveal", `stagger-${Math.min(i + 1, 4)}`);
    });
  });

  const revealItems = document.querySelectorAll(".reveal");
  if (revealItems.length > 0) {
    if (prefersReduced || !("IntersectionObserver" in window)) {
      revealItems.forEach((item) => item.classList.add("is-visible"));
    } else {
      const revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
      );
      revealItems.forEach((item) => revealObserver.observe(item));
      window.setTimeout(() => {
        revealItems.forEach((item) => item.classList.add("is-visible"));
      }, 2500);
    }
  }

  /* ── Seasonal Showroom Hours ───────────────────────────── */
  const updateSeasonalMessage = () => {
    const month = new Date().getMonth(); // 0=Jan ... 10=Nov, 11=Dec
    const isWinter = month >= 10 || month <= 1;
    const shortMsg = isWinter
      ? "Closed for the winter starting Nov 1. Reopening mid-February. Call for inquiries."
      : "M-Th 11-3 · Fri 11-5 · Sat 10-5 · Sun 12-3";
    const fullMsg = isWinter
      ? "Closed for the winter starting November 1. We reopen in mid-February and will post spring hours then."
      : "M-Th 11am-3pm \u00b7 Fri 11am-5pm \u00b7 Sat 10am-5pm \u00b7 Sun 12pm-3pm";

    document.querySelectorAll("[data-seasonal]").forEach((el) => {
      el.textContent = el.dataset.seasonal === "short" ? shortMsg : fullMsg;
    });
  };
  updateSeasonalMessage();

  /* ── Lite YouTube Facades (Click-to-Load) ──────────────── */
  document.querySelectorAll(".yt-lite[data-yt-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.ytId;
      const title = btn.dataset.ytTitle || "US-1 Pools How-To Video";
      if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) return;
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      iframe.title = title;
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
      iframe.allowFullscreen = true;
      btn.replaceWith(iframe);
    });
  });

  /* ── AI Assistant Drawer (Emoji-Free, Safe DOM) ────────── */
  const chatWidget = document.createElement("div");
  chatWidget.className = "chat-widget";

  const chatToggleBtn = document.createElement("button");
  chatToggleBtn.type = "button";
  chatToggleBtn.className = "chat-toggle";
  chatToggleBtn.setAttribute("aria-label", "Open US-1 Pools assistant");
  chatToggleBtn.setAttribute("aria-expanded", "false");
  chatToggleBtn.setAttribute("aria-controls", "chatPanel");

  const chatIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chatIcon.setAttribute("viewBox", "0 0 24 24");
  chatIcon.setAttribute("aria-hidden", "true");
  const chatIconPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  chatIconPath.setAttribute("d", "M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm0 14H5.17L4 17.17V4h16v12z");
  chatIcon.appendChild(chatIconPath);
  chatToggleBtn.appendChild(chatIcon);

  const chatPanel = document.createElement("div");
  chatPanel.className = "chat-panel";
  chatPanel.id = "chatPanel";
  chatPanel.setAttribute("role", "dialog");
  chatPanel.setAttribute("aria-hidden", "true");
  chatPanel.setAttribute("aria-labelledby", "chatPanelTitle");

  const chatHeader = document.createElement("div");
  chatHeader.className = "chat-header";

  const avatar = document.createElement("div");
  avatar.className = "chat-header-avatar";
  avatar.setAttribute("aria-hidden", "true");
  const waveSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  waveSvg.setAttribute("viewBox", "0 0 24 24");
  waveSvg.setAttribute("fill", "none");
  waveSvg.setAttribute("stroke", "currentColor");
  waveSvg.setAttribute("stroke-width", "2");
  waveSvg.setAttribute("stroke-linecap", "round");
  const waveP1 = document.createElementNS("http://www.w3.org/2000/svg", "path");
  waveP1.setAttribute("d", "M2 10c2.5-2 4.5-2 7 0s4.5 2 7 0 4.5-2 6 0");
  const waveP2 = document.createElementNS("http://www.w3.org/2000/svg", "path");
  waveP2.setAttribute("d", "M2 15c2.5-2 4.5-2 7 0s4.5 2 7 0 4.5-2 6 0");
  waveSvg.append(waveP1, waveP2);
  avatar.appendChild(waveSvg);

  const headerInfo = document.createElement("div");
  headerInfo.className = "chat-header-info";
  const headerTitle = document.createElement("h4");
  headerTitle.id = "chatPanelTitle";
  headerTitle.textContent = "US-1 Pools Assistant";
  const headerSub = document.createElement("p");
  headerSub.textContent = "Pools, hot tubs, Chill Therapy, and service";
  headerInfo.append(headerTitle, headerSub);
  chatHeader.append(avatar, headerInfo);
  chatPanel.appendChild(chatHeader);

  const chatMessages = document.createElement("div");
  chatMessages.className = "chat-messages";
  chatMessages.id = "chatMessages";
  chatMessages.setAttribute("role", "log");
  chatMessages.setAttribute("aria-live", "polite");

  const welcomeMsg = document.createElement("div");
  welcomeMsg.className = "chat-msg bot";
  welcomeMsg.textContent = "Welcome to US-1 Pools. Ask about above-ground or in-ground pools, Garden Leisure spas, Chill Therapy cold plunges, financing, or seasonal hours.";
  chatMessages.appendChild(welcomeMsg);
  chatPanel.appendChild(chatMessages);

  const quickActions = document.createElement("div");
  quickActions.className = "chat-quick-actions";
  quickActions.id = "chatQuickActions";
  const quickData = [
    ["What pools do you sell?", "Pools we carry"],
    ["Tell me about Chill Therapy", "Chill Therapy"],
    ["What financing do you offer?", "Financing"],
    ["What are your current hours?", "Hours"],
  ];
  quickData.forEach(([msg, label]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chat-quick-btn";
    btn.dataset.msg = msg;
    btn.textContent = label;
    quickActions.appendChild(btn);
  });
  chatPanel.appendChild(quickActions);

  const inputWrap = document.createElement("div");
  inputWrap.className = "chat-input-wrap";
  const chatInput = document.createElement("input");
  chatInput.className = "chat-input";
  chatInput.id = "chatInput";
  chatInput.type = "text";
  chatInput.placeholder = "Ask about pools, spas, or service...";
  chatInput.autocomplete = "off";
  chatInput.maxLength = 500;
  chatInput.setAttribute("aria-label", "Message US-1 Pools assistant");

  const chatSendBtn = document.createElement("button");
  chatSendBtn.type = "button";
  chatSendBtn.className = "chat-send";
  chatSendBtn.id = "chatSend";
  chatSendBtn.setAttribute("aria-label", "Send message");
  const sendIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  sendIcon.setAttribute("viewBox", "0 0 24 24");
  sendIcon.setAttribute("aria-hidden", "true");
  const sendPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  sendPath.setAttribute("d", "M2.01 21L23 12 2.01 3 2 10l15 2-15 2z");
  sendIcon.appendChild(sendPath);
  chatSendBtn.appendChild(sendIcon);
  inputWrap.append(chatInput, chatSendBtn);
  chatPanel.appendChild(inputWrap);

  chatWidget.append(chatToggleBtn, chatPanel);
  document.body.appendChild(chatWidget);

  let chatOpen = false;
  const conversationHistory = [];
  let chatRequestInFlight = false;

  chatToggleBtn.addEventListener("click", () => {
    chatOpen = !chatOpen;
    chatPanel.classList.toggle("open", chatOpen);
    chatToggleBtn.classList.toggle("open", chatOpen);
    chatToggleBtn.setAttribute("aria-expanded", String(chatOpen));
    chatPanel.setAttribute("aria-hidden", String(!chatOpen));
    chatToggleBtn.setAttribute("aria-label", chatOpen ? "Close US-1 Pools assistant" : "Open US-1 Pools assistant");
    if (chatOpen) {
      loadWebMCP();
      chatInput.focus();
    }
  });

  const appendInlineFormattedText = (parent, text) => {
    const segments = String(text ?? "").split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
    segments.forEach((segment) => {
      if (segment.startsWith("**") && segment.endsWith("**")) {
        const strong = document.createElement("strong");
        strong.textContent = segment.slice(2, -2);
        parent.appendChild(strong);
      } else {
        parent.appendChild(document.createTextNode(segment));
      }
    });
  };

  const appendFormattedMessage = (container, text) => {
    String(text ?? "")
      .split(/\n{2,}/)
      .map((block) => block.split("\n").filter(Boolean))
      .filter((lines) => lines.length > 0)
      .forEach((lines) => {
        if (lines.every((line) => /^([•-])\s+/.test(line))) {
          const list = document.createElement("ul");
          lines.forEach((line) => {
            const item = document.createElement("li");
            appendInlineFormattedText(item, line.replace(/^([•-])\s+/, ""));
            list.appendChild(item);
          });
          container.appendChild(list);
          return;
        }
        const paragraph = document.createElement("p");
        lines.forEach((line, index) => {
          appendInlineFormattedText(paragraph, line);
          if (index < lines.length - 1) paragraph.appendChild(document.createElement("br"));
        });
        container.appendChild(paragraph);
      });
  };

  const addMessage = (text, role) => {
    const msg = document.createElement("div");
    msg.className = `chat-msg ${role}`;
    if (role === "bot") {
      appendFormattedMessage(msg, text);
    } else {
      msg.textContent = text;
    }
    chatMessages.appendChild(msg);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  };

  const pushConversationEntry = (role, content) => {
    conversationHistory.push({ role, content });
    if (conversationHistory.length > 10) {
      conversationHistory.splice(0, conversationHistory.length - 10);
    }
  };

  const updateChatPendingState = (isPending) => {
    chatRequestInFlight = isPending;
    chatSendBtn.disabled = isPending;
    chatInput.disabled = isPending;
    quickActions.querySelectorAll(".chat-quick-btn").forEach((b) => {
      b.disabled = isPending;
    });
  };

  const showTyping = () => {
    const typing = document.createElement("div");
    typing.className = "chat-msg bot typing";
    typing.id = "typingIndicator";
    typing.setAttribute("aria-hidden", "true");
    const dots = document.createElement("div");
    dots.className = "typing-dots";
    for (let i = 0; i < 3; i++) dots.appendChild(document.createElement("span"));
    typing.appendChild(dots);
    chatMessages.appendChild(typing);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  };

  const removeTyping = () => {
    document.getElementById("typingIndicator")?.remove();
  };

  const renderCalculationCard = (calc) => {
    const card = document.createElement("div");
    card.className = "chat-calculation-card";

    const title = document.createElement("div");
    title.className = "chat-calc-title";
    title.textContent = "Estimated Price Range";

    const desc = document.createElement("div");
    desc.className = "chat-calc-desc";
    desc.textContent = calc.description;

    const price = document.createElement("div");
    price.className = "chat-calc-price";
    price.textContent = calc.formattedEstimate;

    const footnote = document.createElement("div");
    footnote.className = "chat-calc-footnote";
    footnote.textContent = "Ballpark estimate only. Request an on-site visit for an exact quote.";

    const link = document.createElement("a");
    link.href = "/contact.html";
    link.className = "chat-calc-btn";
    link.textContent = "Request a Final Quote";

    card.append(title, desc, price, footnote, link);
    chatMessages.appendChild(card);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  };

  const executeAgenticCommands = (reply) => {
    const calculateMatch = reply.match(/\[CALCULATE:\s*([^,]+),\s*([^,]+),\s*([^\]]+)\]/i);
    if (calculateMatch && window.US1PoolsMCP) {
      try {
        const calc = window.US1PoolsMCP.calculatePoolPricing(
          calculateMatch[1].trim().toLowerCase(),
          calculateMatch[2].trim().toLowerCase(),
          calculateMatch[3].trim().toLowerCase()
        );
        window.setTimeout(() => renderCalculationCard(calc), 400);
      } catch (e) {
        console.error("Local calculation failed:", e);
      }
    }

    const galleryMatch = reply.match(/\[GALLERY:\s*(\d+)\]/i);
    if (galleryMatch) {
      const index = Number.parseInt(galleryMatch[1], 10);
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent("us1-pools-open-lightbox", { detail: { index } }));
        addMessage("Opened the project gallery viewer.", "bot");
      }, 400);
    }
  };

  const sendChatMessage = async (text) => {
    const trimmedText = text.trim().slice(0, 500);
    if (!trimmedText || chatRequestInFlight) return;

    addMessage(trimmedText, "user");
    chatInput.value = "";
    quickActions.style.display = "none";
    pushConversationEntry("user", trimmedText);

    showTyping();
    updateChatPendingState(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmedText,
          history: conversationHistory.slice(0, -1),
        }),
      });
      const contentType = response.headers.get("content-type") || "";
      const payload = contentType.includes("application/json")
        ? await response.json()
        : { error: await response.text() };

      removeTyping();
      updateChatPendingState(false);

      if (response.ok && payload.reply) {
        const cleanReply = payload.reply.replace(/\[(CALCULATE|CONTACT|GALLERY):[^\]]+\]/g, "").trim();
        addMessage(cleanReply || "Call us at 919.441.0033 and our team will walk you through your options.", "bot");
        pushConversationEntry("assistant", cleanReply);
        executeAgenticCommands(payload.reply);
      } else {
        addMessage("Our assistant is offline right now. Call us at 919.441.0033 or submit a quote request on our Contact page.", "bot");
      }
    } catch {
      removeTyping();
      updateChatPendingState(false);
      addMessage("Unable to reach the assistant right now. Call us at 919.441.0033 or use the Contact page.", "bot");
    }

    if (chatOpen) chatInput.focus();
  };

  chatSendBtn.addEventListener("click", () => sendChatMessage(chatInput.value));
  chatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sendChatMessage(chatInput.value);
    }
  });
  quickActions.addEventListener("click", (e) => {
    const btn = e.target.closest(".chat-quick-btn");
    if (btn && btn.dataset.msg) sendChatMessage(btn.dataset.msg);
  });
})();
