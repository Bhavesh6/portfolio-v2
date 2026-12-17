/* Bhavesh Waghmare — portfolio runtime (IntersectionObserver + reduced-motion aware) */
(function () {
  "use strict";

  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduced = motionQuery.matches;
  var hasIO = "IntersectionObserver" in window;
  var rootStyles = getComputedStyle(document.documentElement);
  var accentColor = rootStyles.getPropertyValue("--color-accent").trim() || "oklch(89% 0.19 126)";
  var highlightColor = rootStyles.getPropertyValue("--color-ink").trim() || "oklch(95% 0.006 230)";
  var pointLo = rootStyles.getPropertyValue("--point-lo").trim() || "oklch(42% 0.04 245)";
  var pointMid = rootStyles.getPropertyValue("--point-mid").trim() || "oklch(70% 0.04 232)";
  var pointHi = rootStyles.getPropertyValue("--point-hi").trim() || "oklch(96% 0.02 215)";

  /* ── Mobile menu ──────────────────────────────────────────────────── */
  var burger = document.getElementById("burger");
  var links = document.getElementById("navLinks");

  function closeMenu() {
    if (!burger || !links) return;
    links.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-label", "Open menu");
  }

  if (burger && links) {
    burger.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });

    links.addEventListener("click", function (e) {
      if (e.target.tagName === "A") closeMenu();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && links.classList.contains("open")) {
        closeMenu();
        burger.focus();
      }
    });
  }

  /* ── Hero procedural RobotFace (port of face.py) ──────────────────── */
  var finePointer = window.matchMedia("(pointer: fine)").matches;
  var heroFace = null;
  var demoFace = null;
  var heroFaceStateEl = document.getElementById("heroFaceState");

  function setHeroFaceState(name) {
    if (!heroFace) return;
    heroFace.setState(name);
    if (heroFaceStateEl) heroFaceStateEl.textContent = name;
  }

  if (window.RobotFace) {
    var heroCanvas = document.getElementById("heroFace");
    var heroOled = document.getElementById("heroOled");
    var heroCycle = ["calm", "curious", "glee", "skeptic", "focused", "surprised"];
    var heroIdx = 0;

    if (heroCanvas) {
      heroFace = new RobotFace(heroCanvas, { color: accentColor, highlightColor: highlightColor, initial: "calm", reduced: reduced });
      heroFace.start();

      if (heroOled) {
        heroOled.addEventListener("click", function () {
          heroIdx = (heroIdx + 1) % heroCycle.length;
          setHeroFaceState(heroCycle[heroIdx]);
          if (heroIdx % 2 === 1) heroFace.wink("left");
          else heroFace.blink();
        });
      }

      if (hasIO && !reduced) {
        new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) heroFace.start();
          else heroFace.stop();
        }, { threshold: 0 }).observe(heroCanvas);
      }

      if (finePointer && !reduced) {
        var queued = false;
        var ptr = { x: 0, y: 0 };
        var followPointer = function () {
          queued = false;
          var box = heroCanvas.getBoundingClientRect();
          if (!box.width) return;
          var dx = (ptr.x - (box.left + box.width / 2)) / (window.innerWidth / 2);
          var dy = (ptr.y - (box.top + box.height / 2)) / (window.innerHeight / 2);
          heroFace.lookAt(Math.max(-1, Math.min(1, dx)), Math.max(-1, Math.min(1, dy)));
        };

        window.addEventListener("pointermove", function (e) {
          ptr.x = e.clientX;
          ptr.y = e.clientY;
          if (!queued) { queued = true; requestAnimationFrame(followPointer); }
        }, { passive: true });

        document.addEventListener("pointerleave", function () { heroFace.lookAt(null); });
      }
    }

    /* ── Interactive demo RobotFace ────────────────────────────────── */
    var demoCanvas = document.getElementById("demoFace");
    if (demoCanvas) {
      demoFace = new RobotFace(demoCanvas, { color: accentColor, highlightColor: highlightColor, initial: "calm", reduced: reduced });
      demoFace.start();

      if (hasIO && !reduced) {
        new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) demoFace.start();
          else demoFace.stop();
        }, { threshold: 0 }).observe(demoCanvas);
      }

      var demoBtns = document.querySelectorAll(".demo-btn");
      demoBtns.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var face = btn.dataset.face;
          demoBtns.forEach(function (b) {
            b.classList.remove("is-on");
            b.setAttribute("aria-pressed", "false");
          });
          btn.classList.add("is-on");
          btn.setAttribute("aria-pressed", "true");
          demoFace.setState(face);
          setHeroFaceState(face);
          var idx = heroCycle.indexOf(face);
          heroIdx = idx >= 0 ? idx : -1;
        });
      });

      var demoBlink = document.getElementById("demoBlink");
      var demoWink = document.getElementById("demoWink");
      var winkSide = "right";
      if (demoBlink) demoBlink.addEventListener("click", function () { demoFace.blink(); });
      if (demoWink) {
        demoWink.addEventListener("click", function () {
          winkSide = winkSide === "left" ? "right" : "left";
          demoFace.wink(winkSide);
        });
      }

      if (finePointer && !reduced) {
        demoCanvas.addEventListener("pointermove", function (e) {
          var box = demoCanvas.getBoundingClientRect();
          if (!box.width || !box.height) return;
          var dx = ((e.clientX - box.left) / box.width - 0.5) * 2;
          var dy = ((e.clientY - box.top) / box.height - 0.5) * 2;
          demoFace.lookAt(dx, dy);
        }, { passive: true });
        demoCanvas.addEventListener("pointerleave", function () { demoFace.lookAt(null); });
      }

      window.addEventListener("resize", function () {
        demoFace.resize();
      }, { passive: true });
    }
  }

  /* ── Vantage 3D robotics chassis & sensor-field point cloud ──────── */
  var cloudCanvas = document.getElementById("heroCloud");
  var loopEl = cloudCanvas ? cloudCanvas.closest("[data-loop]") : null;
  var loopBtn = loopEl ? loopEl.querySelector("[data-loop-toggle]") : null;

  if (cloudCanvas) {
    var ctx = cloudCanvas.getContext("2d");
    var pts = [];
    var W = 0, H = 0;

    (function buildPoints() {
      var i, a, r, x, y, z;
      for (x = -1.25; x <= 1.25; x += 0.11) {
        for (z = -0.85; z <= 0.85; z += 0.11) {
          var edge = Math.abs(x) > 1.05 || Math.abs(z) > 0.68;
          if (edge || ((Math.round(x * 10) + Math.round(z * 10)) % 2 === 0)) {
            pts.push({ x: x, y: -0.18 + (edge ? 0.06 : 0), z: z, h: edge ? 0.65 : 0.45, found: false });
          }
        }
      }
      var hubs = [[-0.95, -0.92], [0.95, -0.92], [-0.95, 0.92], [0.95, 0.92]];
      hubs.forEach(function (hb) {
        for (i = 0; i < 42; i++) {
          a = (i / 42) * Math.PI * 2;
          r = 0.24;
          pts.push({ x: hb[0] + Math.cos(a) * r, y: -0.26 + Math.sin(a) * 0.14, z: hb[1] + (i % 3 - 1) * 0.06, h: 0.25, found: false });
        }
      });
      for (i = 0; i < 160; i++) {
        a = (i / 160) * Math.PI * 10;
        r = 0.22 + (i % 5) * 0.04;
        y = 0.06 + (i / 160) * 0.48;
        pts.push({ x: Math.cos(a) * r, y: y, z: Math.sin(a) * r, h: 0.85, found: y > 0.44 });
      }
      for (r = 1.6; r <= 3.1; r += 0.36) {
        var count = Math.round(r * 28);
        for (i = 0; i < count; i++) {
          a = (i / count) * Math.PI * 2;
          pts.push({
            x: Math.cos(a) * r,
            y: -0.42 + Math.sin(a * 3 + r) * 0.03,
            z: Math.sin(a) * r,
            h: 0.12,
            found: r > 2.5 && Math.abs(a - 0.85) < 0.28
          });
        }
      }
    })();

    var state = { seen: true, hover: false, focus: false, held: reduced, angle: 0.45, sweep: 0.25, tiltX: 0, tiltY: 0, raf: 0, last: 0 };

    function resizeCloud() {
      var rect = cloudCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      cloudCanvas.width = Math.round(W * dpr);
      cloudCanvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawCloud();
    }

    function drawCloud() {
      if (!W || !H) return;
      ctx.clearRect(0, 0, W, H);

      var cx = W * 0.54;
      var cy = H * 0.46;
      var scale = Math.min(W, H) * 0.27;
      var cosY = Math.cos(state.angle + state.tiltX * 0.14);
      var sinY = Math.sin(state.angle + state.tiltX * 0.14);
      var pitch = 0.48 + state.tiltY * 0.08;
      var cosX = Math.cos(pitch);
      var sinX = Math.sin(pitch);
      var sweepX = -3.4 + state.sweep * 6.8;

      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var rx = p.x * cosY - p.z * sinY;
        var rz = p.x * sinY + p.z * cosY;
        var ry = p.y * cosX - rz * sinX;
        var dz = p.y * sinX + rz * cosX;
        var depth = 4.5 / (4.5 + dz);
        if (depth <= 0.1) continue;

        var sx = cx + rx * scale * depth;
        var sy = cy - ry * scale * depth;
        var distSweep = Math.abs(rx - sweepX);
        var inSweep = distSweep < 0.34;
        var sz = Math.max(1.1, (p.found ? 2.4 : 1.7) * depth);

        ctx.globalAlpha = Math.max(0.16, Math.min(0.95, (depth - 0.55) * 1.15));
        if (p.found) ctx.fillStyle = accentColor;
        else if (inSweep) ctx.fillStyle = pointHi;
        else if (p.h > 0.4) ctx.fillStyle = pointMid;
        else ctx.fillStyle = pointLo;

        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    function syncLoop() {
      var run = state.seen && !state.hover && !state.focus && !state.held && !reduced;
      if (loopEl) loopEl.classList.toggle("is-running", run);
      if (loopBtn) loopBtn.textContent = state.held ? "Play" : "Pause";
      if (run && !state.raf) {
        state.last = performance.now();
        state.raf = requestAnimationFrame(stepCloud);
      } else if (!run && state.raf) {
        cancelAnimationFrame(state.raf);
        state.raf = 0;
      }
    }

    function stepCloud(now) {
      var dt = Math.min((now - state.last) / 1000, 0.05);
      state.last = now;
      state.angle += (Math.PI * 2 / 70) * dt;
      state.sweep = (state.sweep + dt / 7) % 1;
      drawCloud();
      if (state.raf) state.raf = requestAnimationFrame(stepCloud);
    }

    resizeCloud();
    window.addEventListener("resize", function () {
      resizeCloud();
      if (heroFace) heroFace.resize();
    }, { passive: true });

    if (loopBtn) {
      loopBtn.addEventListener("click", function () {
        state.held = !state.held;
        syncLoop();
      });
    }

    if (loopEl) {
      loopEl.addEventListener("pointerenter", function () { state.hover = true; syncLoop(); });
      loopEl.addEventListener("pointerleave", function () { state.hover = false; syncLoop(); });
      loopEl.addEventListener("focusin", function () { state.focus = true; syncLoop(); });
      loopEl.addEventListener("focusout", function () { state.focus = false; syncLoop(); });

      if (finePointer && !reduced) {
        loopEl.addEventListener("pointermove", function (e) {
          var r = loopEl.getBoundingClientRect();
          state.tiltX = ((e.clientX - r.left) / r.width - 0.5) * 2;
          state.tiltY = ((e.clientY - r.top) / r.height - 0.5) * 2;
          if (!state.raf) drawCloud();
        }, { passive: true });
      }
    }

    if (hasIO) {
      new IntersectionObserver(function (entries) {
        state.seen = entries[0].isIntersecting;
        syncLoop();
      }, { threshold: 0 }).observe(cloudCanvas);
    }

    syncLoop();
  }

  /* ── Work category filter tabs ────────────────────────────────────── */
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".seg [role='tab']"));
  var groups = Array.prototype.slice.call(document.querySelectorAll(".work-group[data-group]"));

  function activateTab(tab) {
    var target = tab.dataset.filter;
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    groups.forEach(function (g) {
      g.hidden = target !== "all" && g.dataset.group !== target;
      if (!g.hidden && g.dataset.group === "systems" && demoFace) {
        requestAnimationFrame(function () { demoFace.resize(); });
      }
    });
  }

  tabs.forEach(function (tab, idx) {
    tab.addEventListener("click", function () { activateTab(tab); });
    tab.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      var next = tabs[(idx + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      activateTab(next);
      next.focus();
    });
  });

  /* ── Featured card bullet toggles ─────────────────────────────────── */
  document.querySelectorAll(".feat").forEach(function (card, idx) {
    var points = card.querySelector(".feat-points");
    if (!points) return;
    if (!points.id) points.id = "pts-" + idx;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "points-btn";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", points.id);
    btn.textContent = "What it does";

    points.parentNode.insertBefore(btn, points);
    btn.addEventListener("click", function () {
      var open = card.classList.toggle("points-open");
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "Hide notes" : "What it does";
    });
  });

  /* ── Mobile "show more" for compact hardware index ────────────────── */
  var moreGrid = document.getElementById("moreBuilds");
  var moreBtn = document.getElementById("moreBuildsBtn");
  if (moreGrid && moreBtn) {
    var hiddenCount = Math.max(0, moreGrid.children.length - 2);
    var moreLabel = moreBtn.querySelector(".more-btn-label");
    function setMoreLabel(open) {
      if (moreLabel) moreLabel.textContent = open ? "Show fewer" : "Show " + hiddenCount + " more builds";
    }
    setMoreLabel(false);
    moreBtn.removeAttribute("hidden");
    moreBtn.addEventListener("click", function () {
      var open = moreGrid.classList.toggle("show-all");
      moreBtn.setAttribute("aria-expanded", String(open));
      setMoreLabel(open);
    });
  }

  /* ── One stagger reveal ───────────────────────────────────────────── */
  var revealables = document.querySelectorAll("[data-reveal]");
  if (reduced || !hasIO) {
    revealables.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var revealIO = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var siblings = Array.prototype.slice.call(entry.target.parentElement.children);
        entry.target.style.setProperty("--i", String(Math.min(siblings.indexOf(entry.target), 5)));
        entry.target.classList.add("is-in");
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    revealables.forEach(function (el) { revealIO.observe(el); });
  }

  /* ── Active nav spy ───────────────────────────────────────────────── */
  var navAnchors = Array.prototype.slice.call(document.querySelectorAll(".nav-links a[href^='#']"));
  var spySections = navAnchors.map(function (a) {
    return { el: document.querySelector(a.getAttribute("href")), link: a };
  }).filter(function (s) { return s.el; });

  if (spySections.length && hasIO) {
    var visible = new Set();
    var spyIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      });
      var current = spySections.find(function (s) { return visible.has(s.el); });
      navAnchors.forEach(function (a) { a.classList.remove("active"); });
      if (current) current.link.classList.add("active");
    }, { rootMargin: "-40% 0px -45% 0px" });
    spySections.forEach(function (s) { spyIO.observe(s.el); });
  }
})();
