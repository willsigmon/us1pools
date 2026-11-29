/* ============================================================================
 * US-1 Pools — FHF-Bar Idle-Loaded WebGL2 Pool-Water Sunlight Caustic Wash
 * - Single full-bleed quad (1 draw call), zero dependencies.
 * - Static CSS-first sunlit pool-to-travertine wash paints at frame 0 (CLS = 0).
 * - Loaded strictly after window.load + requestIdleCallback.
 * - pickTier() skips WebGL on mobile (<768px), saveData, low-core (<=4), or
 *   prefers-reduced-motion: reduce.
 * - Live frame-time auto-downgrade (>28ms over 12 frames) -> static CSS wash.
 * - webglcontextlost / webglcontextrestored recovery, IntersectionObserver &
 *   visibilitychange auto-pause, and persisted "Pause water light" toggle.
 * ============================================================================ */
(() => {
  "use strict";

  const STORAGE_KEY = "us1pools_water_light_paused";

  function pickTier() {
    if (window.matchMedia && !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      return "static";
    }
    if (window.innerWidth < 768) return "static";
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && conn.saveData) return "static";
    if (typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 4) {
      return "static";
    }
    return "webgl";
  }

  const VERT_SRC = `#version 300 es
    precision mediump float;
    const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
    out vec2 vUv;
    void main() {
      vec2 p = POS[gl_VertexID];
      vUv = p * 0.5 + 0.5;
      gl_Position = vec4(p, 0.0, 1.0);
    }`;

  const FRAG_SRC = `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform float uTime;
    uniform vec2 uRes;
    out vec4 outColor;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float causticLayer(vec2 uv, float t) {
      vec2 warp = vec2(
        noise(uv * 2.1 + vec2(t * 0.14, -t * 0.11)),
        noise(uv * 2.1 + vec2(-t * 0.12, t * 0.16) + 5.2)
      );
      vec2 p = uv * 4.2 + warp * 1.15;
      vec2 i = floor(p);
      vec2 f = fract(p);
      float minDist = 1.0;
      float secondDist = 1.0;
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 nb = vec2(float(x), float(y));
          float h = hash21(i + nb);
          vec2 pt = nb + 0.5 + 0.36 * sin(t * 0.42 + 6.2831 * vec2(h, fract(h * 17.3)));
          float d = length(pt - f);
          if (d < minDist) {
            secondDist = minDist;
            minDist = d;
          } else if (d < secondDist) {
            secondDist = d;
          }
        }
      }
      float ridge = smoothstep(0.18, 0.0, secondDist - minDist);
      return ridge * ridge;
    }

    void main() {
      vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
      vec2 uv = vUv * aspect;

      float c1 = causticLayer(uv * 0.85, uTime);
      float c2 = causticLayer(uv * 1.35 + vec2(1.7, -0.9), uTime * 0.78 + 3.1);
      float caustic = clamp(c1 * 0.62 + c2 * 0.38, 0.0, 1.0);

      // Dissolve smoothly from sunlit shallow pool water (upper-right) into dry warm travertine (lower-left)
      float copyMask = smoothstep(0.28, 0.72, vUv.x) * 0.65 + smoothstep(0.32, 0.88, vUv.y) * 0.55;
      float travertineDissolve = smoothstep(0.05, 0.68, vUv.y);
      float mask = clamp(copyMask, 0.0, 1.0) * travertineDissolve;

      // Subtle anti-banding film dither
      float dither = (hash21(gl_FragCoord.xy) - 0.5) * (1.0 / 255.0);

      vec3 waterLight = vec3(0.42, 0.82, 0.86);
      vec3 sunWarmth = vec3(0.96, 0.92, 0.82);
      vec3 col = mix(sunWarmth, waterLight, smoothstep(0.25, 0.85, vUv.x)) + dither;
      float alpha = caustic * mask * 0.14;

      outColor = vec4(col, alpha);
    }`;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function mountCausticField(hero) {
    if (!hero || hero.dataset.causticMounted === "true") return;
    if (pickTier() !== "webgl") return;

    const canvas = document.createElement("canvas");
    canvas.className = "hero-caustic-canvas";
    canvas.setAttribute("aria-hidden", "true");

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    const vao = gl.createVertexArray();
    const uTime = gl.getUniformLocation(program, "uTime");
    const uRes = gl.getUniformLocation(program, "uRes");

    hero.dataset.causticMounted = "true";
    hero.insertBefore(canvas, hero.firstChild);

    // User "Pause water light" control
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "caustic-toggle";
    let userPaused = false;
    try {
      userPaused = localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      userPaused = false;
    }

    function syncToggleUi() {
      toggleBtn.setAttribute("aria-pressed", String(userPaused));
      toggleBtn.textContent = userPaused ? "Resume water light" : "Pause water light";
    }
    syncToggleUi();
    hero.appendChild(toggleBtn);

    let rafId = null;
    let inView = true;
    let docHidden = document.hidden;
    let contextLost = false;
    let downgraded = false;
    let slowFrames = 0;
    let lastTs = 0;
    let elapsed = 0;

    function resize() {
      const rect = hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    }

    function renderFrame(dtSec) {
      elapsed += dtSec;
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = 0;
    }

    function downgradeToStatic() {
      downgraded = true;
      stopLoop();
      canvas.classList.add("is-hidden");
      toggleBtn.remove();
    }

    function shouldRun() {
      return !downgraded && !contextLost && !userPaused && inView && !docHidden;
    }

    function tick(ts) {
      rafId = null;
      if (!shouldRun()) return;
      const dtMs = lastTs ? ts - lastTs : 16.6;
      lastTs = ts;

      if (dtMs > 28) {
        slowFrames += 1;
        if (slowFrames >= 12) {
          downgradeToStatic();
          return;
        }
      } else {
        slowFrames = Math.max(0, slowFrames - 1);
      }

      renderFrame(Math.min(dtMs, 50) / 1000);
      rafId = requestAnimationFrame(tick);
    }

    function startLoop() {
      if (rafId === null && shouldRun()) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    }

    toggleBtn.addEventListener("click", () => {
      userPaused = !userPaused;
      try {
        localStorage.setItem(STORAGE_KEY, userPaused ? "1" : "0");
      } catch {}
      syncToggleUi();
      if (userPaused) {
        stopLoop();
      } else {
        startLoop();
      }
    });

    canvas.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
      contextLost = true;
      stopLoop();
      canvas.classList.add("is-hidden");
    });

    canvas.addEventListener("webglcontextrestored", () => {
      contextLost = false;
      canvas.classList.remove("is-hidden");
      resize();
      startLoop();
    });

    document.addEventListener("visibilitychange", () => {
      docHidden = document.hidden;
      if (docHidden) stopLoop();
      else startLoop();
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          inView = Boolean(entries[0] && entries[0].isIntersecting);
          if (inView) startLoop();
          else stopLoop();
        },
        { threshold: 0 }
      ).observe(hero);
    }

    if (window.matchMedia) {
      const mql = window.matchMedia("(prefers-reduced-motion: no-preference)");
      const onMotionChange = () => {
        if (!mql.matches) downgradeToStatic();
      };
      if (mql.addEventListener) mql.addEventListener("change", onMotionChange);
    }

    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (window.innerWidth < 768) {
          downgradeToStatic();
          return;
        }
        resize();
      }, 160);
    });

    resize();
    renderFrame(0);
    canvas.classList.add("is-ready");
    startLoop();
  }

  function scheduleMount() {
    const hero = document.querySelector(".hero");
    if (!hero) return;
    const run = () => mountCausticField(hero);
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 2000 });
    } else {
      window.setTimeout(run, 600);
    }
  }

  if (document.readyState === "complete") {
    scheduleMount();
  } else {
    window.addEventListener("load", scheduleMount, { once: true });
  }
})();
