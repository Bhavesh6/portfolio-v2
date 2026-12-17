# Portfolio — Bhavesh Waghmare

Personal site for an embedded systems and robotics engineer.
Live at **https://bhavesh6.github.io/portfolio-v2/**

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies.
Open `index.html` and it runs.

## What is in here

| File | What it does |
|---|---|
| `index.html` | Single-page markup and icon sprite |
| `tokens.css`, `base.css`, `styles.css` | Design tokens, base rules, layout, and Vantage instrumentation styles |
| `face.js` | Browser port of `echo_core/face_rig.py` and `echo_core/avatar_widget.py` from Echo Companion (`Bhavesh6/echo-companion`) |
| `script.js` | Navigation, point-cloud stage, project filter tabs, and interactive face bindings |
| `og-source.svg`, `favicon.svg` | Sources the social card and icons are rendered from |

## The robot is a real port

The face is not a drawing. It is a browser port of `echo_core/face_rig.py` and `echo_core/avatar_widget.py` from [echo-companion](https://github.com/Bhavesh6/echo-companion): 4-corner cubic Bezier eyes, curved eyelids, damped spring interpolation, `EyeDart` micro-saccades, smoothstep blinking and winking, and procedural mouth curves.

Design lineage: [pycozmo](https://github.com/zayfod/pycozmo), the
[Cozmo SDK](https://github.com/anki/cozmo-python-sdk),
[esp32-eyes](https://github.com/playfultechnology/esp32-eyes) and
[RoboEyes](https://github.com/FluxGarage/RoboEyes).

There is a playable version of it next to that project in the Work section.

## Running it locally

```bash
python -m http.server 8099
```

Then open `http://localhost:8099`. Note that this server caches aggressively, so
hard refresh with `Ctrl+Shift+R` after editing.

## Accessibility and motion

Everything is IntersectionObserver based, with no scroll listeners. All motion is
gated behind `prefers-reduced-motion`, while expression switching, blinking, and
winking remain responsive when reduced motion is requested.

## Credit

Built with AI assistance. The hardware it describes was not.
