# Traveling wireframe lighting — LATTICE-FX-001

Protected baseline: `dbe0e215d275c79b58b6724b42df13446dca80e8`.
Remote recovery tag: `recovery/lattice-fx-001-prechange-dbe0e215-20261209`.
Feature branch/worktree: `feature/traveling-wireframe-fx`,
`/workspace/sites/traveling-wireframe`.
Public destination: https://lattice8844.github.io/ .

## Scope and behavior

Small, softly blended blood-orange points trace only existing purple border
sides on the main interface and ordinary managed windows, including the music
player's outer frame. Existing borders, artwork, controls and layout remain.
Every presentation parent, iframe interior and slide is excluded.

Travel is a constant 30 CSS pixels/second, including silence. Existing music
analyser samples are read without altering the audio graph, playback, waveform,
FFT settings or Safari startup. A separate smoothed RMS envelope gently changes
brightness and, after sustained activity, raises the number of points from one
to two, then three. At the owner's request, WebKit is capped at two points
(including Safari and other iPhone browsers); Chromium and Firefox retain three.
Quiet periods still use one in every engine. The second point travels in the opposite direction; points
pass through one another. Lower activity gradually returns to one point.
No flashing, color cycling or new audio controller is involved.

`LIGHT_SETTINGS` in `js/wireframe-lights.js` centralizes speed, point radius,
trail, sampling, envelope and count thresholds. The local blood-orange accent
is in `wireframe-lights.css`; the existing violet `--line` token supplies the
faint trail. An optional dynamic import in `js/desktop.js` passes a read-only
closure for the already-existing player. Failure to load the decoration does
not stop desktop initialization.

Each point uses a small, bounded SVG tile in a moving HTML sprite, rather than
repainting a whole-window SVG. One shared animation callback handles visible surfaces. ResizeObserver updates
local border geometry; dragging moves the host and its attached overlay together.
Window events and host observers handle opening, closing, minimizing, restoring
and maximizing. Passive scroll compensation keeps sidebar lighting on its
border. FX OFF, Stabilize Lattice, reduced motion and hidden documents stop the
decoration. Overlays ignore pointer input; destruction removes listeners,
observers, animation callbacks and temporary elements.

## Implementation references and verification

Established SVG gradient and requestAnimationFrame techniques were consulted:
[radialGradient](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/radialGradient),
[gradientUnits](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/gradientUnits),
[stroke-dasharray](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/stroke-dasharray),
[analyser samples](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode/getFloatTimeDomainData),
and [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame).
These references add no runtime dependencies.

Focused tests: `node --test docs/traveling-wireframe.test.mjs` — 23/23 passed.
The buildless GitHub root has no package.json, lint or test:media script. Existing
Node/LinkeDOM media and desktop regression checks are run from the preserved
external harness without restructuring the website or weakening assertions.
The original WAV checks passed 18/18. The applicable archived regression suite
passed 107/109, with its two historical monitor/window-state failures reproduced
separately on the untouched protected baseline. No assertions were removed.

A final paired Linux WebKit sample with nine visible borders and two points
measured 17ms median / 27ms p95 frame intervals; the same page with this decoration
removed measured 22ms / 44ms. Cloud scheduling varies, so this establishes no
measured material regression in that sample, not a speedup. Earlier three-point
WebKit measurements were materially slower. The owner approved the lighter
two-point WebKit cap; no frame-rate throttle or playback change was added.
Chromium measured approximately 16.7ms intervals with three points.
Final browser checks passed 42/42 across Chromium desktop, Chromium touch mobile
and Linux WebKit mobile, with zero JavaScript errors. Checks include window
controls, exclusions, 30px/s idle travel, engine-specific point counts, FX OFF,
reduced motion, Stabilize, visibility handling and bounded local drawing tiles.

Evidence is saved outside the deployed source at
`/workspace/traveling-wireframe-evidence/`: full diff, raw test output, browser
JSON, real screenshots, read-only research records, preservation checks,
performance comparisons, release receipt and rollback rehearsal.
Headless Chromium and Linux WebKit checks are not physical iPhone Safari tests.
The browser visibility assertion simulates the document visibility event;
it does not establish an actual mobile app-switch result. The real Chromium
WAV/waveform smoke disables only next-track background preparation in that
temporary test page to avoid another complete WAV download. Production audio
code and assets remain byte-identical.

## Rollback

The feature is integrated as a non-fast-forward merge. The completion record
contains the exact merge SHA and a rehearsal proving its inverse restores the
baseline Git tree. To undo only this feature without rewriting history:

```sh
git revert -m 1 <traveling-wireframe-merge-sha>
git push origin main
```

The existing GitHub Pages workflow publishes that revert. Verify its build SHA
and public files before calling rollback complete. The remote recovery tag and
baseline remain available; the original ChatGPT Sites copy is unchanged.
