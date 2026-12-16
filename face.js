/* ═══════════════════════════════════════════════════════════════════
   RobotFace — Browser port of Bhavesh6/echo-companion (echo_core/face_rig.py)

   Implements the 5-layer FaceLayerComposer:
     1. Damped spring interpolation across per-eye & global face parameters
     2. KeepFaceAlive respiration sway & multi-frequency micro-saccades
     3. EyeDart directional squash, pseudo-3D convergence, & hotspot lead
     4. Smoothstep blink + independent single-eye wink with area-preserving flare
     5. Procedural mouth curve / speech RMS reactivity

   Each eye is drawn from 4-corner independent Bezier radii with curved upper
   and lower eyelids carved cleanly via destination-out compositing.
   ═══════════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";

  function clamp(v, lo, hi) {
    if (!isFinite(v)) return 0;
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(u) {
    var x = clamp(u, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  var EYE_DEFAULTS = {
    cx: 0, cy: 0, sx: 1, sy: 1, ang: 0,
    uirx: 0.35, uiry: 0.35, uorx: 0.35, uory: 0.35,
    lirx: 0.35, liry: 0.35, lorx: 0.35, lory: 0.35,
    uly: 0, ula: 0, ulb: 0,
    lly: 0, lla: 0, llb: 0,
    hx: 0, hy: -0.15
  };

  var EYE_KEYS = Object.keys(EYE_DEFAULTS);

  function makeEye(overrides) {
    var o = {};
    for (var i = 0; i < EYE_KEYS.length; i++) {
      var k = EYE_KEYS[i];
      o[k] = overrides && overrides[k] !== undefined ? overrides[k] : EYE_DEFAULTS[k];
    }
    return o;
  }

  function makePreset(cfg) {
    cfg = cfg || {};
    var left = makeEye(cfg.left);
    var right = makeEye(cfg.right || cfg.left);
    return {
      fcx: cfg.fcx || 0,
      fcy: cfg.fcy || 0,
      fsx: cfg.fsx !== undefined ? cfg.fsx : 1,
      fsy: cfg.fsy !== undefined ? cfg.fsy : 1,
      fang: cfg.fang || 0,
      mOpen: cfg.mOpen || 0,
      mCurve: cfg.mCurve !== undefined ? cfg.mCurve : 0.16,
      mWidth: cfg.mWidth !== undefined ? cfg.mWidth : 64,
      omega: cfg.omega || 13,
      left: left,
      right: right
    };
  }

  /* Presets ported directly from echo_core/face_rig.py */
  var PRESETS = {
    calm: makePreset({ mCurve: 0.20, omega: 12 }),
    idle: makePreset({ mCurve: 0.20, omega: 12 }),
    happy: makePreset({
      fcy: -5, mCurve: 0.75, mWidth: 76, omega: 14,
      left: { sx: 1.08, sy: 0.92, uorx: 0.44, uory: 0.44, lorx: 0.18, lory: 0.18, lly: 0.46, llb: -0.72 }
    }),
    glee: makePreset({
      fcy: -10, mCurve: 0.88, mWidth: 82, omega: 15,
      left: { sx: 1.10, sy: 0.86, uirx: 0.44, uiry: 0.44, uorx: 0.48, uory: 0.48, lly: 0.56, llb: -0.88 }
    }),
    curious: makePreset({
      fang: 7.5, mCurve: 0.14, omega: 16,
      left: { sx: 1.15, sy: 1.18, ulb: -0.26, hy: -0.18 },
      right: { sx: 1.06, sy: 0.88, ulb: -0.12, hy: -0.10 }
    }),
    listening: makePreset({
      fang: 4.0, mCurve: 0.18, omega: 16,
      left: { sx: 1.14, sy: 1.16, ulb: -0.22, hy: -0.10 },
      right: { sx: 1.10, sy: 1.02, ulb: -0.16, hy: -0.10 }
    }),
    focused: makePreset({
      fcy: -6, mCurve: 0.05, omega: 15,
      left: { cx: 4, sx: 1.02, sy: 0.88, uirx: 0.14, uiry: 0.14, uorx: 0.14, uory: 0.14, lirx: 0.14, liry: 0.14, lorx: 0.14, lory: 0.14, uly: 0.34, lly: 0.34 },
      right: { cx: -4, sx: 1.02, sy: 0.88, uirx: 0.14, uiry: 0.14, uorx: 0.14, uory: 0.14, lirx: 0.14, liry: 0.14, lorx: 0.14, lory: 0.14, uly: 0.34, lly: 0.34 }
    }),
    thinking: makePreset({
      fang: 3.0, mCurve: -0.06, omega: 14,
      left: { sx: 1.02, sy: 1.04, uly: 0.0, ulb: -0.10 },
      right: { sx: 1.02, sy: 0.96, uirx: 0.18, uiry: 0.18, uly: 0.36, ula: -4, ulb: 0.48, lly: 0.08 }
    }),
    skeptic: makePreset({
      fang: 3.0, mCurve: -0.06, omega: 14,
      left: { sx: 1.02, sy: 1.04, uly: 0.0, ulb: -0.10 },
      right: { sx: 1.02, sy: 0.96, uirx: 0.18, uiry: 0.18, uly: 0.36, ula: -4, ulb: 0.48, lly: 0.08 }
    }),
    speaking: makePreset({
      mCurve: 0.38, mWidth: 70, mOpen: 0.22, omega: 16,
      left: { sx: 1.04, sy: 1.04, lly: 0.16, llb: -0.30 }
    }),
    surprised: makePreset({
      fsx: 1.06, fsy: 1.08, mOpen: 0.35, mCurve: -0.10, mWidth: 46, omega: 20,
      left: { sx: 1.18, sy: 1.22, ula: -6, ulb: -0.22 }
    }),
    awe: makePreset({
      fsx: 1.06, fsy: 1.08, mOpen: 0.32, mCurve: 0.35, mWidth: 54, omega: 18,
      left: { sx: 1.18, sy: 1.22, uorx: 0.42, uory: 0.42, ulb: -0.20, lly: 0.08, llb: -0.18 }
    }),
    worried: makePreset({
      fcy: 2, mCurve: -0.38, omega: 11,
      left: { sx: 1.02, sy: 0.96, uirx: 0.20, uiry: 0.20, uly: 0.10, ula: -16, ulb: 0.04, lly: 0.04 }
    }),
    sad: makePreset({
      fcy: 6, mCurve: -0.55, omega: 11,
      left: { sy: 0.84, uirx: 0.20, uiry: 0.20, uly: 0.16, ula: -22, ulb: 0.08, lly: 0.08 }
    }),
    squint: makePreset({
      fcy: -3, mCurve: 0.0, omega: 15,
      left: { cx: 4, sx: 1.06, sy: 0.86, uirx: 0.12, uiry: 0.12, uorx: 0.12, uory: 0.12, lirx: 0.12, liry: 0.12, lorx: 0.12, lory: 0.12, uly: 0.40, lly: 0.40 },
      right: { cx: -4, sx: 1.06, sy: 0.86, uirx: 0.12, uiry: 0.12, uorx: 0.12, uory: 0.12, lirx: 0.12, liry: 0.12, lorx: 0.12, lory: 0.12, uly: 0.40, lly: 0.40 }
    }),
    sleepy: makePreset({
      fcy: 5, fsy: 0.94, mOpen: 0.18, mCurve: -0.06, omega: 9,
      left: { sy: 0.92, uly: 0.50, ula: -4, ulb: 0.24, lly: 0.14, llb: -0.10 }
    }),
    angry: makePreset({
      fcy: 8, mCurve: -0.45, omega: 18,
      left: { cx: 4, sx: 1.02, sy: 0.90, uirx: 0.14, uiry: 0.14, lirx: 0.40, liry: 0.40, lorx: 0.40, lory: 0.40, uly: 0.32, ula: 16, ulb: 0.05, lly: 0.16, llb: -0.10 },
      right: { cx: -4, sx: 1.02, sy: 0.90, uirx: 0.14, uiry: 0.14, lirx: 0.40, liry: 0.40, lorx: 0.40, lory: 0.40, uly: 0.32, ula: 16, ulb: 0.05, lly: 0.16, llb: -0.10 }
    })
  };

  function springStep(val, vel, target, omega, dt) {
    var zeta = 0.82;
    var acc = omega * omega * (target - val) - 2 * zeta * omega * vel;
    vel += acc * dt;
    val += vel * dt;
    return [val, vel];
  }

  /* Draws a 4-corner independent Bezier rounded rectangle (K = 0.55228) */
  function traceFourCornerEye(ctx, x, y, w, h, side, p) {
    var tl = side < 0 ? { rx: p.uorx, ry: p.uory } : { rx: p.uirx, ry: p.uiry };
    var tr = side < 0 ? { rx: p.uirx, ry: p.uiry } : { rx: p.uorx, ry: p.uory };
    var br = side < 0 ? { rx: p.lirx, ry: p.liry } : { rx: p.lorx, ry: p.lory };
    var bl = side < 0 ? { rx: p.lorx, ry: p.lory } : { rx: p.lirx, ry: p.liry };

    var tlrx = Math.min(w * 0.48, tl.rx * w), tlry = Math.min(h * 0.48, tl.ry * h);
    var trrx = Math.min(w * 0.48, tr.rx * w), trry = Math.min(h * 0.48, tr.ry * h);
    var brrx = Math.min(w * 0.48, br.rx * w), brry = Math.min(h * 0.48, br.ry * h);
    var blrx = Math.min(w * 0.48, bl.rx * w), blry = Math.min(h * 0.48, bl.ry * h);
    var k = 0.55228;

    ctx.beginPath();
    ctx.moveTo(x + tlrx, y);
    ctx.lineTo(x + w - trrx, y);
    ctx.bezierCurveTo(x + w - trrx * (1 - k), y, x + w, y + trry * (1 - k), x + w, y + trry);
    ctx.lineTo(x + w, y + h - brry);
    ctx.bezierCurveTo(x + w, y + h - brry * (1 - k), x + w - brrx * (1 - k), y + h, x + w - brrx, y + h);
    ctx.lineTo(x + blrx, y + h);
    ctx.bezierCurveTo(x + blrx * (1 - k), y + h, x, y + h - blry * (1 - k), x, y + h - blry);
    ctx.lineTo(x, y + tlry);
    ctx.bezierCurveTo(x, y + tlry * (1 - k), x + tlrx * (1 - k), y, x + tlrx, y);
    ctx.closePath();
  }

  function carveLid(ctx, x, y, w, h, side, isUpper, depthFrac, angleDeg, bend) {
    if (depthFrac <= 0.002 && Math.abs(bend) <= 0.002 && Math.abs(angleDeg) <= 0.2) return;
    var steps = 10;
    var angRad = (angleDeg * Math.PI) / 180;
    var tiltShift = Math.tan(angRad) * (w * 0.35);
    var innerTilt = side < 0 ? tiltShift : -tiltShift;
    var outerTilt = -innerTilt;

    ctx.beginPath();
    if (isUpper) {
      ctx.moveTo(x - 4, y - 6);
      for (var i = 0; i <= steps; i++) {
        var xf = i / steps;
        var baseLine = y + depthFrac * h;
        var edgeTilt = lerp(side < 0 ? outerTilt : innerTilt, side < 0 ? innerTilt : outerTilt, smoothstep(xf));
        var arch = bend * h * 0.45 * Math.sin(xf * Math.PI);
        ctx.lineTo(x + xf * w, baseLine + edgeTilt + arch);
      }
      ctx.lineTo(x + w + 4, y - 6);
    } else {
      ctx.moveTo(x - 4, y + h + 6);
      for (var j = 0; j <= steps; j++) {
        var xf2 = j / steps;
        var baseLine2 = y + h - depthFrac * h;
        var edgeTilt2 = lerp(side < 0 ? outerTilt : innerTilt, side < 0 ? innerTilt : outerTilt, smoothstep(xf2));
        var arch2 = -bend * h * 0.45 * Math.sin(xf2 * Math.PI);
        ctx.lineTo(x + xf2 * w, baseLine2 - edgeTilt2 + arch2);
      }
      ctx.lineTo(x + w + 4, y + h + 6);
    }
    ctx.closePath();
    ctx.fill();
  }

  function RobotFace(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.color = opts.color || "#c8f560";
    this.highlightColor = opts.highlightColor || "#eef6ff";
    this.autoLook = opts.autoLook !== false;
    this.reduced = !!opts.reduced;

    this.state = PRESETS[opts.initial] ? opts.initial : "idle";
    this.target = makePreset(PRESETS[this.state]);
    this.cur = makePreset(PRESETS[this.state]);
    this.vel = {
      fcx: 0, fcy: 0, fsx: 0, fsy: 0, fang: 0, mOpen: 0, mCurve: 0, mWidth: 0,
      left: makeEye({}), right: makeEye({})
    };
    for (var i = 0; i < EYE_KEYS.length; i++) {
      this.vel.left[EYE_KEYS[i]] = 0;
      this.vel.right[EYE_KEYS[i]] = 0;
    }

    this._t = 0;
    this._blinkT = null;
    this._nextBlink = rand(2.2, 4.8);
    this._winkSide = 0;
    this._winkT = null;
    this._lookX = 0;
    this._lookY = 0;
    this._lookTX = 0;
    this._lookTY = 0;
    this._prevLookX = 0;
    this._prevLookY = 0;
    this._nextLook = rand(2.0, 4.6);
    this._pointer = null;
    this._raf = null;
    this._last = 0;
    this._w = 0;
    this._h = 0;

    this.resize();
    if (global.ResizeObserver) {
      var self = this;
      this._ro = new ResizeObserver(function () { self.resize(); });
      this._ro.observe(canvas);
    }
  }

  RobotFace.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    var w = Math.round(r.width * dpr);
    var h = Math.round(r.height * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._w = r.width;
    this._h = r.height;
    if (this.reduced) this.draw();
  };

  RobotFace.prototype.setState = function (name) {
    var key = String(name || "").toLowerCase();
    if (!PRESETS[key]) return;
    this.state = key;
    this.target = makePreset(PRESETS[key]);
    if (this.reduced) {
      this.cur = makePreset(PRESETS[key]);
      this.draw();
    }
  };

  RobotFace.prototype.blink = function () {
    if (this._blinkT === null) this._blinkT = 0;
  };

  RobotFace.prototype.wink = function (side) {
    if (this._winkT === null) {
      this._winkSide = side === "right" ? 1 : -1;
      this._winkT = 0;
    }
  };

  RobotFace.prototype.lookAt = function (nx, ny) {
    this._pointer = nx === null ? null : { x: clamp(nx, -1, 1), y: clamp(ny, -1, 1) };
  };

  RobotFace.prototype.update = function (dt) {
    this._t += dt;
    var w = this.target.omega || 13;

    // Layer 1: Damped spring step toward target preset
    var globals = ["fcx", "fcy", "fsx", "fsy", "fang", "mOpen", "mCurve", "mWidth"];
    for (var g = 0; g < globals.length; g++) {
      var gk = globals[g];
      var resG = springStep(this.cur[gk], this.vel[gk], this.target[gk], w, dt);
      this.cur[gk] = resG[0];
      this.vel[gk] = resG[1];
    }
    for (var i = 0; i < EYE_KEYS.length; i++) {
      var ek = EYE_KEYS[i];
      var resL = springStep(this.cur.left[ek], this.vel.left[ek], this.target.left[ek], w, dt);
      this.cur.left[ek] = resL[0];
      this.vel.left[ek] = resL[1];
      var resR = springStep(this.cur.right[ek], this.vel.right[ek], this.target.right[ek], w, dt);
      this.cur.right[ek] = resR[0];
      this.vel.right[ek] = resR[1];
    }

    // Autonomous idle gaze & blinking
    if (this.state !== "sleepy") {
      this._nextBlink -= dt;
      if (this._nextBlink <= 0 && this._blinkT === null) {
        this.blink();
        this._nextBlink = rand(2.6, 5.4);
      }
    }

    if (this._pointer) {
      this._lookTX = this._pointer.x;
      this._lookTY = this._pointer.y;
    } else if (this.autoLook && this.state !== "sleepy" && this.state !== "focused") {
      this._nextLook -= dt;
      if (this._nextLook <= 0) {
        this._lookTX = rand(-0.85, 0.85);
        this._lookTY = rand(-0.55, 0.55);
        this._nextLook = rand(2.0, 4.6);
      }
    } else {
      this._lookTX = 0;
      this._lookTY = 0;
    }

    var lookK = 1 - Math.pow(0.05, dt * 3);
    this._prevLookX = this._lookX;
    this._prevLookY = this._lookY;
    this._lookX = lerp(this._lookX, this._lookTX, lookK);
    this._lookY = lerp(this._lookY, this._lookTY, lookK);

    if (this._blinkT !== null) {
      this._blinkT += dt;
      if (this._blinkT >= 0.17) this._blinkT = null;
    }
    if (this._winkT !== null) {
      this._winkT += dt;
      if (this._winkT >= 0.24) this._winkT = null;
    }
  };

  RobotFace.prototype.draw = function () {
    var W = this._w, H = this._h;
    if (!W || !H) return;
    var ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);

    // Layer 2: KeepFaceAlive respiration + multi-sine micro-saccade wander
    var isSleepy = this.state === "sleepy";
    var respSin = this.reduced ? 0 : Math.sin(this._t * Math.PI * 0.5);
    var microX = (this.reduced || isSleepy) ? 0 : 1.8 * Math.sin(this._t * 1.7) + 0.9 * Math.sin(this._t * 3.9 + 0.8);
    var microY = (this.reduced || isSleepy) ? 0 : 1.3 * Math.sin(this._t * 1.3 + 1.2) + 0.6 * Math.cos(this._t * 3.1);

    // Layer 3: EyeDart velocity squash + pseudo-3D convergence
    var vx = (this._lookX - this._prevLookX) * 28;
    var vy = (this._lookY - this._prevLookY) * 28;
    var speed = Math.hypot(vx, vy);
    var dartSx = 1, dartSy = 1;
    if (!this.reduced && speed > 0.01) {
      var ux = vx / speed, uy = vy / speed;
      var ks = Math.min(0.12, speed * 0.08);
      dartSx = 1 + ks * ux * ux - 0.5 * ks * uy * uy;
      dartSy = 1 + ks * uy * uy - 0.5 * ks * ux * ux;
    }

    // Layer 4: Smoothstep blink + single-eye wink
    var blinkAmt = this._blinkT === null ? 0 : Math.sin((this._blinkT / 0.17) * Math.PI);
    var winkAmt = this._winkT === null ? 0 : Math.sin((this._winkT / 0.24) * Math.PI);
    var talkPulse = (!this.reduced && this.state === "speaking")
      ? 0.5 + 0.5 * Math.sin(this._t * 11) * Math.cos(this._t * 6.3)
      : 0;

    var baseW = W * 0.23 * this.cur.fsx;
    var baseH = H * 0.50 * this.cur.fsy;
    var eyeGap = W * 0.17 * this.cur.fsx;
    var scaleRef = Math.min(W, H) / 140;

    var gx = this._lookX * W * 0.095;
    var gy = this._lookY * H * 0.085;
    var centerX = W * 0.5 + (this.cur.fcx * 0.35 * scaleRef) + gx + microX;
    var centerY = H * 0.45 + (this.cur.fcy * 0.35 * scaleRef) + gy + microY + respSin * 1.8 + blinkAmt * 3;

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate((this.cur.fang * Math.PI) / 180);

    var eyes = [
      { side: -1, p: this.cur.left, conv: 1 + 0.06 * this._lookX },
      { side: 1, p: this.cur.right, conv: 1 - 0.06 * this._lookX }
    ];

    for (var i = 0; i < 2; i++) {
      var item = eyes[i];
      var ep = item.p;
      var ef = Math.max(blinkAmt, item.side === this._winkSide ? winkAmt : 0);

      var ew = baseW * ep.sx * dartSx * item.conv * (1 + 0.14 * ef);
      var eh = baseH * ep.sy * dartSy * (1 + 0.025 * respSin) * (1 - 0.12 * ef) * (1 + 0.05 * talkPulse);
      var ex = item.side * eyeGap + ep.cx * 0.35 * scaleRef - ew * 0.5;
      var ey = ep.cy * 0.35 * scaleRef - eh * 0.5;

      // Render onto offscreen-like isolated step via save/destination-out per eye
      ctx.save();
      ctx.translate(ex + ew * 0.5, ey + eh * 0.5);
      ctx.rotate((ep.ang * Math.PI) / 180);
      ctx.translate(-(ex + ew * 0.5), -(ey + eh * 0.5));

      ctx.fillStyle = this.color;
      traceFourCornerEye(ctx, ex, ey, ew, eh, item.side, ep);
      ctx.fill();

      // Specular hotspot inside eye
      ctx.save();
      traceFourCornerEye(ctx, ex, ey, ew, eh, item.side, ep);
      ctx.clip();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = this.highlightColor;
      var hx = ex + ew * (0.5 + clamp(ep.hx + 0.18 * this._lookX, -0.4, 0.4));
      var hy = ey + eh * (0.5 + clamp(ep.hy + 0.12 * this._lookY, -0.4, 0.4));
      ctx.beginPath();
      ctx.ellipse(hx, hy, ew * 0.22, eh * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Carve curved upper & lower eyelids
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      var uly = clamp(ep.uly + ef * (1 - ep.uly), 0, 1);
      carveLid(ctx, ex, ey, ew, eh, item.side, true, uly, ep.ula, ep.ulb);
      carveLid(ctx, ex, ey, ew, eh, item.side, false, ep.lly, ep.lla, ep.llb);
      ctx.restore();

      ctx.restore();
    }

    // Layer 5: Subtle procedural mouth curve / speech RMS line
    var mw = (this.cur.mWidth / 64) * W * 0.16;
    var my = baseH * 0.62;
    var mOpen = clamp(this.cur.mOpen + (this.state === "speaking" && !this.reduced ? 0.24 * talkPulse : 0), 0, 1);
    var mBend = this.cur.mCurve * H * 0.085;

    ctx.strokeStyle = this.color;
    ctx.lineWidth = Math.max(2, scaleRef * 1.9);
    ctx.lineCap = "round";
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    ctx.moveTo(-mw * 0.5, my);
    ctx.quadraticCurveTo(0, my + mBend, mw * 0.5, my);
    if (mOpen > 0.06) {
      ctx.quadraticCurveTo(0, my + mBend + mOpen * H * 0.11, -mw * 0.5, my);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.restore();
  };

  RobotFace.prototype.start = function () {
    if (this._raf) return;
    var self = this;
    if (this.reduced) {
      this.draw();
      return;
    }
    this._last = performance.now();
    var tick = function (now) {
      var dt = Math.min((now - self._last) / 1000, 0.05);
      self._last = now;
      self.update(dt);
      self.draw();
      self._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  };

  RobotFace.prototype.stop = function () {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
  };

  RobotFace.STATES = Object.keys(PRESETS);
  global.RobotFace = RobotFace;
})(window);
