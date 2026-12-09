# Layer 001 // LAW

New independent FILES presentation, added to the existing GitHub Pages site. The original ChatGPT Site remains unchanged.

## Inputs and isolation

- Baseline: `3d8a69e9a0ca275a837fa27e9abf9d5d5d2400ac`.
- Protected recovery tag: `recovery/layer001-prechange-3d8a69e`.
- Branch: `feature/layer001-law`; worktree `/workspace/sites/layer001-law`.
- Original recording: `layer 001 Edit 1 Export 1.m4a`, transferred through a private draft release because the chat attachment exceeded the transfer tool limit. Runtime filename: `prototype/lattice-net-layer001/media/Layer_001_The_Law_of_the_House.m4a`.
- SHA-256: `1f684774a0443551f3e828b02cfc3256a1f3ae95fb9b63bed0c1095ead880b98`; 34,994,710 bytes; AAC stereo 48 kHz; 35:48.5. Full decode passed.
- Authoritative transcript: supplied `Law vs Obedience Thought Experiment.pdf`, 20 pages. The earlier illustrated `The_Law_of_the_House.pdf` is a reference deck, not the spoken transcript.
- All 265 original dialogue turns remain, with their original speaker assignments. The owner authorized filling two audio-only omissions; these were appended to LATTICE GIRL's existing turns 138 and 258 (zero-based) near 18:30 and 34:42. Exact additions and provenance: `approved-audio-additions.json`. All other supplied text remains unchanged.
- Local stable-ts/tiny.en forced alignment supplies native-media word timings, using the established export format and unchanged synchronization engine. Timings are model estimates, not a claim of a complete human listening review. Low-confidence and zero-width words remain explicitly flagged in the data.
- Eight PNGs are 1376 × 768. Only Slide 01 required the established mirrored lower-corner repair. The original footer label/frame was retained; pixels outside the recorded patch are identical. Slides 02–08 are byte-identical to the ZIP. See `watermark-verification.json`.

## Runtime files

- `js/layer001-presentation.js`: independent icon, iframe registration and existing lifecycle.
- `js/layer001-slides.js`: the supplied trigger schedule, images, existing slide behavior.
- `js/layer001-slide-art.js`: original artwork dimensions/control bounds; reuse of the established slide artwork helper.
- `prototype/lattice-net-layer001/`: copied component, recording, aligned transcript, original GIF, and eight slides.
- The only pre-existing files edited are `js/desktop.js` (register the new presentation) and `js/layout.js` (add independent application IDs). All four previous presentations, media, scripts, styles, startup handlers and shared window manager remain byte-identical to the recovery baseline. All 145 pre-existing files were checked.

## Slide schedule

01 04:19; 02 08:37; 03 13:48; 04 19:29; 05 21:48; 06 24:29; 07 27:30; 08 30:50.

Desktop slides use the artwork as the window. Phones retain standard window chrome. Existing close/minimize recall, toggles, alternation, seeking and fresh 90-second timers are reused. The heart slider and GIF activation occur through the copied, unchanged local component. Existing selected-only loading is preserved: inactive presentations do not fetch their recordings, transcripts or slides.

## Verification

Raw automated results, browser results and loading measurements are retained here and in `/workspace/layer001-evidence/`. `layer001-presentation.test.mjs` is the test source used in the external harness. The harness has a `dist` symlink to the buildless site root and reuses the already installed LinkeDOM from the original repository. No runtime packages or dependencies were added. Tests are run with `node --test`; this GitHub root has no package.json, lint or test:media scripts. Existing archived checks are run from the external harness so the website is not restructured for testing.

Browser checks use actual Chromium media playback and touch/mobile emulation. Physical iPhone Safari and a complete human listen-through are not claimed. Browser verification does not replace owner acceptance.

99 targeted/regression tests passed. The complete five-presentation browser run passed 36 groups with no JavaScript page errors. Additional real browser checks cover all eight natural triggers and native minimize/close/recall at 1440 × 900, 390 × 844 and 844 × 390, both recovered passages during advancing media playback, and an observed 89.98-second automatic close. The first supplementary landscape test used offscreen touch coordinates; the harness was corrected to scroll the existing slider into view, and all three viewport runs then passed. No application change was needed.

## Save and rollback

The feature is saved as its dedicated Git commit and its deployment commit. A recovery tag preserves the complete preceding site. To reverse the feature without rewriting history, run `git revert FEATURE_COMMIT` on main and push main using the existing workflow; replace FEATURE_COMMIT with the value recorded in the completion report. A separate rollback rehearsal verifies that reverting the feature produces the exact baseline tree, then restores the feature before integration. Do not force-push or reset production. The original ChatGPT Site is not part of this deployment.

Complete binary diff and the final commit/deployment receipts are retained in `/workspace/layer001-evidence/`. The GitHub commit also exposes the full change set.
