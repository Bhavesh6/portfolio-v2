/* ═══════════════════════════════════════════════════════════════════
   Bhavesh Waghmare - portfolio
   IntersectionObserver only, no scroll listeners.
   Motion is gated on prefers-reduced-motion throughout.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduced = motionQuery.matches;
  var hasIO = "IntersectionObserver" in window;

  /* ── mobile menu ────────────────────────────────────────────────── */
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

  /* ── nav picks up a border once you leave the top ───────────────── */
  var nav = document.getElementById("nav");
  if (nav && hasIO) {
    var sentinel = document.createElement("div");
    sentinel.setAttribute("aria-hidden", "true");
    sentinel.style.cssText = "position:absolute;top:0;left:0;width:1px;height:1px;pointer-events:none";
    document.body.prepend(sentinel);

    new IntersectionObserver(function (entries) {
      nav.classList.toggle("stuck", !entries[0].isIntersecting);
    }).observe(sentinel);
  }

  /* ═══════════════════════════════════════════════════════════════
     SKETCH-IN
     The page is a sketchbook, so the drawings draw themselves:
     every stroke runs its own dash offset, and fills arrive once
     the outline that holds them is finished.
     ═══════════════════════════════════════════════════════════════ */
  var GEOM = "path, circle, rect, ellipse, line, polyline, polygon";

  function sketchIn(root, opts) {
    if (reduced || typeof root.animate !== "function") return;

    opts = opts || {};
    var delay = opts.delay || 0;
    var stroke = opts.stroke || 620;
    var stagger = opts.stagger || 45;
    var ease = "cubic-bezier(.65,0,.35,1)";

    Array.prototype.forEach.call(root.querySelectorAll(GEOM), function (el, i) {
      var at = delay + i * stagger;
      var len = 0;

      try { len = el.getTotalLength(); } catch (e) { /* not a geometry element */ }

      if (len > 0) {
        el.style.strokeDasharray = len + "px";
        el.animate(
          [{ strokeDashoffset: len + "px" }, { strokeDashoffset: "0px" }],
          { duration: stroke, delay: at, easing: ease, fill: "backwards" }
        );
      }

      // fills land after their outline, so nothing floats unbounded
      var fill = getComputedStyle(el).fill;
      if (fill && fill !== "none") {
        el.animate(
          [{ fillOpacity: 0 }, { fillOpacity: getComputedStyle(el).fillOpacity }],
          { duration: 420, delay: at + stroke * 0.55, easing: "ease-out", fill: "backwards" }
        );
      }
    });
  }

  // hero art draws on load, in the order you would actually draw it
  // the flat robot is now only the no-3d fallback, so only draw it on if
  // it is actually being shown. Measuring paths in a display:none tree is
  // wasted work and getTotalLength can come back as zero.
  var bot = document.querySelector(".bot");
  if (bot && bot.getClientRects().length) {
    sketchIn(bot, { delay: 260, stroke: 700, stagger: 55 });
  }

  var heroArrow = document.querySelector(".scribble-arrow");
  if (heroArrow) sketchIn(heroArrow, { delay: 620, stroke: 480, stagger: 90 });

  // the underline lands right after the words it emphasises
  var markLine = document.querySelector(".mark-line");
  if (markLine) sketchIn(markLine, { delay: 900, stroke: 620 });

  /* ═══════════════════════════════════════════════════════════════
     THE ROBOT'S FACE
     Both faces are the companion robot's own code (face.js), so the
     mascot is a running build rather than a drawing of one.
     ═══════════════════════════════════════════════════════════════ */
  var finePointer = window.matchMedia("(pointer: fine)").matches;
  var heroFace = null;

  if (window.RobotFace) {
    var heroCanvas = document.getElementById("heroFace");

    if (heroCanvas) {
      heroFace = new RobotFace(heroCanvas, { reduced: reduced });
      heroFace.start();

      // the drawn stand-in has done its job now the real face is running
      var fallbackEyes = document.querySelector(".bot-eyes-fallback");
      if (fallbackEyes) fallbackEyes.style.display = "none";

      // only run the loop while the robot is actually on screen
      if (hasIO && !reduced) {
        new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) heroFace.start();
          else heroFace.stop();
        }, { threshold: 0 }).observe(heroCanvas);
      }

      // the eyes follow your cursor, and go back to idle drifting when it leaves
      if (finePointer && !reduced) {
        var queued = false;
        var ptr = { x: 0, y: 0 };

        var rig = document.querySelector(".b3-rig");

        var followPointer = function () {
          queued = false;
          var box = heroCanvas.getBoundingClientRect();
          if (!box.width) return;
          var dx = (ptr.x - (box.left + box.width / 2)) / (window.innerWidth / 2);
          var dy = (ptr.y - (box.top + box.height / 2)) / (window.innerHeight / 2);
          dx = Math.max(-1, Math.min(1, dx));
          dy = Math.max(-1, Math.min(1, dy));

          heroFace.lookAt(dx, dy);

          // and the whole body turns toward you, not just the eyes
          if (rig) {
            rig.style.setProperty("--ry", (dx * 26 - 6).toFixed(1) + "deg");
            rig.style.setProperty("--rx", (-dy * 12 - 4).toFixed(1) + "deg");
          }
        };

        window.addEventListener("pointermove", function (e) {
          ptr.x = e.clientX;
          ptr.y = e.clientY;
          if (!queued) { queued = true; requestAnimationFrame(followPointer); }
        }, { passive: true });

        document.addEventListener("pointerleave", function () { heroFace.lookAt(null); });

        // it perks up when you are about to click something important
        Array.prototype.forEach.call(document.querySelectorAll(".hero-cta .btn"), function (b) {
          b.addEventListener("pointerenter", function () { heroFace.setState("happy"); });
          b.addEventListener("pointerleave", function () { heroFace.setState("idle"); });
        });
      }
    }

    /* ── the playable one, next to the project it belongs to ──────── */
    var demoCanvas = document.getElementById("demoFace");

    if (demoCanvas) {
      var demoFace = new RobotFace(demoCanvas, { reduced: reduced });
      demoFace.start();

      if (hasIO && !reduced) {
        new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) demoFace.start();
          else demoFace.stop();
        }, { threshold: 0 }).observe(demoCanvas);
      }

      var demoBtns = document.querySelectorAll(".demo-btn");
      Array.prototype.forEach.call(demoBtns, function (btn) {
        btn.addEventListener("click", function () {
          Array.prototype.forEach.call(demoBtns, function (b) { b.classList.remove("is-on"); });
          btn.classList.add("is-on");
          demoFace.setState(btn.dataset.face);
        });
      });
    }

    /* ═══════════════════════════════════════════════════════════════
       THE LITTLE ONE
       It is not on a timeline. It picks something to do, does it, gets
       bored, and picks again, so it never loops predictably.
       ═══════════════════════════════════════════════════════════════ */
    var buddy = document.getElementById("buddy");
    var buddyFace = null;
    var buddyStarted = false;

    // Decorative, so it sits out on small screens and under reduced motion.
    // This is checked lazily rather than once at load: opening the page in a
    // narrow window used to skip the robot forever, even after you maximised.
    var roomForBuddy = window.matchMedia("(min-width: 901px)");

    function initBuddy() {
      if (buddyStarted || !buddy || reduced || !roomForBuddy.matches) return;
      buddyStarted = true;
      buddy.hidden = false;

      var bubble = document.getElementById("buddyBubble");
      var propUse = document.getElementById("buddyPropUse");
      buddyFace = new RobotFace(document.getElementById("buddyFace"), { reduced: false });
      buddyFace.start();

      var ACTS = [
        { face: "happy",     cls: "act-wave",   prop: null,        say: "hi." },
        { face: "idle",      cls: "act-snooze", prop: "#p-zzz",    say: null },
        { face: "thinking",  cls: "act-ponder", prop: "#p-bulb",   say: "hmm." },
        { face: "thinking",  cls: "act-solder", prop: "#p-wrench", say: "brb, soldering" },
        { face: "listening", cls: "act-spark",  prop: "#p-spark",  say: "oops." },
        { face: "happy",     cls: "act-hop",    prop: null,        say: null },
        { face: "listening", cls: "",           prop: null,        say: null },
        { face: "happy",     cls: "",           prop: "#p-heart",  say: "nice build." }
      ];

      var lastAct = -1;
      var actTimer = null;
      var walkTimer = null;

      /* ── wandering ───────────────────────────────────────────────
         It does not stay put. Each cycle it strolls somewhere new
         along the bottom of the viewport, then finds something to do
         wherever it ends up. Speed is fixed, so long trips take
         longer, which is what makes it read as walking. */
      var WALK_SPEED = 62;                  // px per second along the floor
      var CLIMB_SPEED = 44;                 // slower going up, naturally
      var MARGIN = 20;
      var bx = MARGIN + 4;                  // where it stands
      var by = 0;                           // how far up the edge it has got
      var lastVertical = false;

      /* Where it must stand for its feet to touch a side edge once rotated
         90 degrees. Rotating puts the soles about 53px from the box centre,
         so these line them up with x=0 and x=innerWidth exactly. */
      function leftWallX() { return 2; }
      function rightWallX() { return Math.max(2, window.innerWidth - 106); }

      function maxX() { return rightWallX(); }

      function atWall() {
        return Math.abs(bx - leftWallX()) < 12 || Math.abs(bx - rightWallX()) < 12;
      }
      function maxUp() {
        return Math.round(window.innerHeight * 0.45);
      }

      function placeNow(x, y) {
        bx = x; by = y;
        buddy.style.setProperty("--walk-dur", "0s");
        buddy.style.setProperty("--bx", x + "px");
        buddy.style.setProperty("--by", y + "px");
      }

      /* It roams the perimeter rather than the whole window, so it never
         wanders across the text: along the floor, and up the left or right
         margin. One axis at a time, so it walks or climbs, never drifts. */
      function travelThen(done) {
        var limit = maxX();
        var tx = bx, ty = by;

        /* One axis at a time: it walks the bottom edge, and when it happens
           to be at a side edge it may climb that instead. Both edges of the
           window are real boundaries, which is what makes this read. */
        var vertical = false;

        if (by < -4) {
          vertical = true;              // up the wall: always come back down
          ty = 0;
        } else if (atWall() && !lastVertical && Math.random() < 0.55) {
          vertical = true;
          ty = -(90 + Math.random() * (maxUp() - 90));
          buddy.style.setProperty("--climb-rot",
            (Math.abs(bx - leftWallX()) < 12 ? 90 : -90) + "deg");
        } else if (Math.random() < 0.35) {
          // head for an edge, so there is something to climb next time
          tx = (Math.random() < 0.5) ? leftWallX() : rightWallX();
        } else {
          var tries = 0;
          do {
            tx = MARGIN + Math.random() * (limit - MARGIN);
            tries++;
          } while (Math.abs(tx - bx) < Math.min(180, limit * 0.35) && tries < 8);
        }

        // a climb must be followed by a walk, so it explores instead of
        // pacing up and down one edge of the window
        lastVertical = vertical;

        var dist = vertical ? Math.abs(ty - by) : Math.abs(tx - bx);
        var dur = Math.max(0.6, dist / (vertical ? CLIMB_SPEED : WALK_SPEED));

        buddy.style.setProperty("--lean", vertical ? "0deg" : ((tx > bx ? 5 : -5) + "deg"));
        buddy.style.setProperty("--walk-dur", dur + "s");
        // commit the new duration BEFORE moving, otherwise the transition
        // still uses the previous value (0s) and the poor thing teleports
        void buddy.offsetWidth;
        buddy.style.setProperty("--bx", tx + "px");
        buddy.style.setProperty("--by", ty + "px");
        buddy.classList.add(vertical ? "climbing" : "walking");
        buddyFace.setState(vertical ? "thinking" : "listening");
        bx = tx; by = ty;

        clearTimeout(walkTimer);
        walkTimer = setTimeout(function () {
          buddy.classList.remove("walking", "climbing");
          buddy.style.setProperty("--lean", "0deg");
          buddy.style.setProperty("--walk-dur", "0s");
          // stand back up once it is down, or it stays lying on its side
          if (by >= -4) buddy.style.setProperty("--climb-rot", "0deg");
          done();
        }, dur * 1000 + 60);
      }

      placeNow(bx, by);

      // keep it on screen if the window changes size under it
      window.addEventListener("resize", function () {
        if (buddy.hidden) return;
        placeNow(Math.min(bx, maxX()), Math.max(by, -maxUp()));
      }, { passive: true });

      function clearAct() {
        for (var i = 0; i < ACTS.length; i++) {
          if (ACTS[i].cls) buddy.classList.remove(ACTS[i].cls);
        }
        buddy.classList.remove("has-prop", "talking");
      }

      /* Halt mid-stroll. The travel is a CSS transition, so dropping the
         walking class alone would stop the legs while it kept gliding.
         Read where it actually is and pin it there. */
      function stopWalk() {
        clearTimeout(walkTimer);
        var wasClimbing = buddy.classList.contains("climbing");

        if (buddy.classList.contains("walking") || wasClimbing) {
          var t = getComputedStyle(buddy).transform;
          if (t && t !== "none" && window.DOMMatrixReadOnly) {
            var m = new DOMMatrixReadOnly(t);
            bx = m.m41;
            by = m.m42;
          }
          // interrupted mid-climb: put it back on its feet on the floor,
          // otherwise whatever it does next happens lying on its side
          if (wasClimbing) by = 0;
          buddy.style.setProperty("--walk-dur", "0s");
          buddy.style.setProperty("--bx", bx + "px");
          buddy.style.setProperty("--by", by + "px");
        }
        buddy.classList.remove("walking", "climbing");
        buddy.style.setProperty("--lean", "0deg");
        buddy.style.setProperty("--climb-rot", "0deg");
      }

      function perform(act, hold) {
        stopWalk();
        clearAct();
        // let the class drop out of the DOM before re-adding, so a repeat
        // of the same activity still replays its animation
        void buddy.offsetWidth;

        if (act.cls) buddy.classList.add(act.cls);
        if (act.prop) {
          propUse.setAttribute("href", act.prop);
          buddy.classList.add("has-prop");
        }
        if (act.say) {
          bubble.textContent = act.say;
          buddy.classList.add("talking");
        }
        buddyFace.setState(act.face);

        clearTimeout(actTimer);
        actTimer = setTimeout(function () {
          clearAct();
          buddyFace.setState("idle");
          actTimer = setTimeout(next, 900 + Math.random() * 2400);
        }, hold || (2200 + Math.random() * 2600));
      }

      function pickAct() {
        var i = Math.floor(Math.random() * ACTS.length);
        if (i === lastAct) i = (i + 1) % ACTS.length;   // never twice running
        lastAct = i;
        return ACTS[i];
      }

      // stroll somewhere, then find something to do there. Occasionally it
      // just gets on with it without moving, so the rhythm is not a metronome.
      function next() {
        if (!freed) return;            // it is still up in the hero
        if (Math.random() < 0.75) {
          travelThen(function () { perform(pickAct()); });
        } else {
          perform(pickAct());
        }
      }

      /* ── picking it up ───────────────────────────────────────────
         Grab it and it stops what it was doing and dangles. Let go and
         it falls, accelerating, lands with a complaint, then gets on
         with its day from wherever you dropped it. */
      var dragging = false, dragMoved = false, grabDX = 0, grabDY = 0;

      function floorTop() {
        // where the top of it sits when standing on the floor (--by: 0)
        return window.innerHeight - parseFloat(getComputedStyle(buddy).bottom) - buddy.offsetHeight;
      }

      buddy.addEventListener("pointerdown", function (e) {
        dragging = true;
        dragMoved = false;

        stopWalk();
        clearTimeout(actTimer);
        clearAct();

        var r = buddy.getBoundingClientRect();
        grabDX = e.clientX - r.left;
        grabDY = e.clientY - r.top;

        buddy.classList.add("grabbed");
        buddyFace.setState("listening");
        bubble.textContent = "whoa!";
        buddy.classList.add("talking");
        buddy.style.setProperty("--walk-dur", "0s");
        buddy.setPointerCapture(e.pointerId);
      });

      buddy.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        dragMoved = true;
        var limit = maxX();
        var top = floorTop();
        bx = Math.max(0, Math.min(limit, e.clientX - grabDX));
        by = Math.max(-top, Math.min(0, (e.clientY - grabDY) - top));
        buddy.style.setProperty("--bx", bx + "px");
        buddy.style.setProperty("--by", by + "px");
      });

      function drop(e) {
        if (!dragging) return;
        dragging = false;
        try { buddy.releasePointerCapture(e.pointerId); } catch (err) {}
        buddy.classList.remove("grabbed", "talking");

        var fall = Math.abs(by);
        var dur = Math.min(0.85, Math.sqrt(fall) / 30) || 0.15;

        // gravity: start slow, arrive fast
        buddy.style.transitionTimingFunction = "cubic-bezier(.45,0,.9,.35)";
        buddy.style.setProperty("--walk-dur", dur + "s");
        void buddy.offsetWidth;
        by = 0;
        buddy.style.setProperty("--by", "0px");

        clearTimeout(walkTimer);
        walkTimer = setTimeout(function () {
          buddy.style.transitionTimingFunction = "";
          buddy.style.setProperty("--walk-dur", "0s");
          lastVertical = false;
          perform(
            fall > 90
              ? { face: "sad", cls: "act-hop", prop: null, say: "oof." }
              : { face: "happy", cls: "act-hop", prop: "#p-heart", say: "hey!" },
            2000
          );
        }, dur * 1000 + 60);
      }

      buddy.addEventListener("pointerup", drop);
      buddy.addEventListener("pointercancel", drop);

      // poke it and it reacts, but only if you did not just drag it
      buddy.addEventListener("click", function () {
        if (dragMoved) { dragMoved = false; return; }
        perform({ face: "happy", cls: "act-hop", prop: "#p-heart", say: "hey!" }, 2000);
      });

      // stop thinking about it while the tab is in the background
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
          clearTimeout(actTimer);
          clearTimeout(walkTimer);
          buddy.classList.remove("walking", "climbing");
          buddyFace.stop();
        } else {
          buddyFace.start();
          actTimer = setTimeout(next, 1500);
        }
      });

      /* ── it is the hero's robot, not a second one ────────────────
         While the hero is on screen the robot is up there in its frame.
         Scroll past and it climbs out and follows you; scroll back and
         it returns to its post. Only ever one of them visible. */
      var heroBotEl = document.querySelector(".hero-bot");
      // null, not false, so the very first call always runs and settles
      // which of the two robots should be the visible one
      var freed = null;
      var dropTimer = null;
      var freeTimer = null;
      var hasDropped = false;

      function setFree(yes) {
        if (yes === freed) return;
        freed = yes;

        if (yes) {
          buddy.classList.add("freed");
          // the drop is an entrance, so it plays once. Replaying it on every
          // scroll back down past the hero just reads as the robot resizing.
          if (!hasDropped) {
            hasDropped = true;
            buddy.classList.add("dropping");
            clearTimeout(dropTimer);
            dropTimer = setTimeout(function () { buddy.classList.remove("dropping"); }, 620);
          }
          if (heroFace) heroFace.stop();
          buddyFace.start();
          // it arrives near where it jumped down from
          var r = heroBotEl ? heroBotEl.getBoundingClientRect() : null;
          placeNow(r ? Math.max(MARGIN, Math.min(maxX(), r.left)) : MARGIN + 4, 0);
          lastVertical = false;
          clearTimeout(actTimer);
          actTimer = setTimeout(function () {
            perform({ face: "happy", cls: "act-hop", prop: null, say: "made it." }, 2200);
          }, 500);
        } else {
          clearTimeout(dropTimer);
          buddy.classList.remove("freed", "dropping");
          stopWalk();
          clearAct();
          clearTimeout(actTimer);
          buddyFace.stop();
          if (heroFace) heroFace.start();
        }
      }

      if (heroBotEl && hasIO) {
        // settle before switching: scrubbing the scrollbar across the hero
        // boundary would otherwise hand back and forth and replay the drop
        new IntersectionObserver(function (entries) {
          var away = !entries[0].isIntersecting;
          clearTimeout(freeTimer);
          freeTimer = setTimeout(function () { setFree(away); }, 220);
        }, { threshold: 0.35 }).observe(heroBotEl);
      } else {
        setFree(true);
      }

      /* ── it gets out of the way of anything clickable ────────────
         Sampling a few points through its body is cheaper and more
         honest than measuring every button: it asks what is actually
         underneath it right now, wherever the page has scrolled to. */
      function checkShy() {
        if (buddy.hidden || !freed) return;

        var stage = buddy.querySelector(".buddy-stage");
        var r = stage ? stage.getBoundingClientRect() : null;
        if (!r || !r.width) return;

        // sample a grid over the whole body, not just near the feet: what it
        // covers is usually up at head height, which sampling low missed
        var points = [];
        var cols = [0.2, 0.5, 0.8];
        var rows = [0.2, 0.5, 0.85];
        for (var c = 0; c < cols.length; c++) {
          for (var q = 0; q < rows.length; q++) {
            points.push([r.left + r.width * cols[c], r.top + r.height * rows[q]]);
          }
        }

        var covering = false;

        for (var i = 0; i < points.length && !covering; i++) {
          var stack = document.elementsFromPoint(points[i][0], points[i][1]) || [];
          for (var j = 0; j < stack.length; j++) {
            var el = stack[j];
            if (!el.closest || el.closest("#buddy")) continue;
            if (el.closest("a, button")) { covering = true; break; }
          }
        }

        buddy.classList.toggle("shy", covering);
      }

      setInterval(checkShy, 300);

      /* ── it reacts to what you are looking at ────────────────────
         A cooldown keeps it from commentating on everything, which
         would go from charming to exhausting very quickly. */
      var lastReact = 0;
      function react(act, hold, minGap) {
        var now = Date.now();
        if (buddy.hidden || !freed || now - lastReact < (minGap || 4000)) return;
        // never interrupt a climb: cutting it short drops the robot back to
        // the floor mid-way, which is why climbs looked like they never moved
        if (buddy.classList.contains("climbing")) return;
        lastReact = now;
        perform(act, hold);
      }

      var SECTION_ACTS = {
        "#about":   { face: "thinking",  cls: "act-ponder", prop: "#p-bulb",   say: "that's him." },
        "#build":   { face: "happy",     cls: "act-solder", prop: "#p-wrench", say: "my favourite bit." },
        "#work":    { face: "listening", cls: "act-hop",    prop: null,        say: "ten of them!" },
        "#wins":    { face: "happy",     cls: "act-hop",    prop: "#p-heart",  say: "we won that." },
        "#contact": { face: "listening", cls: "act-wave",   prop: null,        say: "say hello?" }
      };

      window.__buddyReactTo = function (id) {
        var act = SECTION_ACTS[id];
        if (act) react(act, 3200, 2500);
      };

      // leaning over a featured project
      var PEEKS = ["ooh, this one.", "that one took a while.", "look at that.", "solid build."];
      Array.prototype.forEach.call(document.querySelectorAll(".feat"), function (card) {
        card.addEventListener("pointerenter", function () {
          react({
            face: "happy", cls: "", prop: "#p-bulb",
            say: PEEKS[Math.floor(Math.random() * PEEKS.length)]
          }, 2200, 6000);
        });
      });

      // press an emotion on the demo and the little one copies it
      Array.prototype.forEach.call(document.querySelectorAll(".demo-btn"), function (btn) {
        btn.addEventListener("click", function () {
          react({ face: btn.dataset.face, cls: "", prop: null, say: null }, 2600, 900);
        });
      });

      // it notices when you are heading for the door
      document.addEventListener("pointerleave", function () {
        react({ face: "sad", cls: "", prop: null, say: "aw." }, 2000, 20000);
      });
    }

    initBuddy();
    // and again if the window grows into having room for it
    if (roomForBuddy.addEventListener) roomForBuddy.addEventListener("change", initBuddy);
    else if (roomForBuddy.addListener) roomForBuddy.addListener(initBuddy);

    window.addEventListener("resize", function () {
      initBuddy();
      if (heroFace) heroFace.resize();
      if (demoCanvas && demoFace) demoFace.resize();
      if (buddyFace) buddyFace.resize();
    }, { passive: true });
  }

  /* ── reveal on enter ────────────────────────────────────────────── */
  var revealables = document.querySelectorAll(".reveal");

  if (reduced || !hasIO) {
    Array.prototype.forEach.call(revealables, function (el) { el.classList.add("seen"); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;

        // stagger siblings so a grid lands in sequence, not all at once
        var siblings = Array.prototype.slice.call(entry.target.parentElement.children);
        var i = siblings.indexOf(entry.target);
        entry.target.style.transitionDelay = Math.min(i, 5) * 70 + "ms";
        entry.target.style.animationDelay = Math.min(i, 5) * 70 + "ms";

        entry.target.classList.add("seen");
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -60px 0px" });

    Array.prototype.forEach.call(revealables, function (el) { revealObserver.observe(el); });
  }

  /* ── section art draws when you reach it ────────────────────────── */
  if (hasIO && !reduced) {
    var artObserver = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        sketchIn(entry.target, { stroke: 700, stagger: 110 });
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.4 });

    var contactDoodle = document.querySelector(".contact-doodle");
    if (contactDoodle) artObserver.observe(contactDoodle);
  }

  /* ── timeline draws downward as you reach it ────────────────────── */
  var road = document.querySelector(".road");
  if (road) {
    if (reduced || !hasIO) {
      road.classList.add("drawn");
    } else {
      new IntersectionObserver(function (entries, obs) {
        if (!entries[0].isIntersecting) return;
        road.classList.add("drawn");
        obs.disconnect();
      }, { threshold: 0.12 }).observe(road);
    }
  }

  /* ── each featured card can fold its own bullets away ───────────── */
  /* Built in JS so the markup stays clean and, without JS, the bullets
     are simply visible. CSS decides whether the control shows at all. */
  Array.prototype.forEach.call(document.querySelectorAll(".feat"), function (card) {
    var points = card.querySelector(".feat-points");
    if (!points) return;

    if (!points.id) points.id = "pts-" + Math.random().toString(36).slice(2, 8);

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "points-btn";
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", points.id);
    btn.innerHTML = '<span>What it does</span>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';

    points.parentNode.insertBefore(btn, points);

    btn.addEventListener("click", function () {
      var open = card.classList.toggle("points-open");
      btn.setAttribute("aria-expanded", String(open));
      btn.querySelector("span").textContent = open ? "Hide" : "What it does";
    });
  });

  /* ── "show more" for the compact builds, phones only ────────────── */
  var moreGrid = document.getElementById("moreBuilds");
  var moreBtn = document.getElementById("moreBuildsBtn");

  if (moreGrid && moreBtn) {
    var narrow = window.matchMedia("(max-width: 720px)");
    var hiddenCount = Math.max(0, moreGrid.children.length - 2);

    function applyCollapse(on) {
      // never collapse once the reader has chosen to see them all
      if (moreBtn.getAttribute("aria-expanded") === "true") return;
      moreGrid.classList.toggle("is-collapsed", on);
      moreBtn.hidden = !on;
    }

    moreBtn.querySelector(".more-btn-label").textContent = "Show " + hiddenCount + " more builds";
    applyCollapse(narrow.matches);

    moreBtn.addEventListener("click", function () {
      var open = moreGrid.classList.toggle("is-collapsed") === false;
      moreBtn.setAttribute("aria-expanded", String(open));
      moreBtn.querySelector(".more-btn-label").textContent =
        open ? "Show fewer" : "Show " + hiddenCount + " more builds";
    });

    var onWidth = function () { applyCollapse(narrow.matches); };
    if (narrow.addEventListener) narrow.addEventListener("change", onWidth);
    else if (narrow.addListener) narrow.addListener(onWidth);
    // belt and braces: some embedded/preview browsers miss the matchMedia
    // change event on a programmatic resize, so watch the window too
    window.addEventListener("resize", onWidth, { passive: true });
  }

  /* ── highlight the section you're in ────────────────────────────── */
  var navAnchors = document.querySelectorAll(".nav-links a[href^='#']");
  var sections = [];

  Array.prototype.forEach.call(navAnchors, function (a) {
    var el = document.querySelector(a.getAttribute("href"));
    if (el) sections.push({ el: el, link: a });
  });

  if (sections.length && hasIO) {
    var visible = new Set();
    var lastSection = null;

    var spyObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });

      var current = null;
      sections.forEach(function (s) {
        if (visible.has(s.el) && !current) current = s;
      });

      Array.prototype.forEach.call(navAnchors, function (a) { a.classList.remove("active"); });
      if (!current) return;
      current.link.classList.add("active");

      // let the little one comment on where you have got to
      if (current.link.hash !== lastSection) {
        lastSection = current.link.hash;
        if (window.__buddyReactTo) window.__buddyReactTo(lastSection);
      }
    }, { rootMargin: "-45% 0px -45% 0px" });

    sections.forEach(function (s) { spyObserver.observe(s.el); });
  }
})();
