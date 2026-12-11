# Layer 009

Independent restoration of Layer 009 using the existing LATTICE NET presentation component. Existing Canaan, Noah and Layers 001/004/006 remain intact.

## Recovery and scope

- Baseline: `d40dc40e6f58720726e971af382eb691a6816492`.
- Recovery tag: `recovery/layer009-prechange-d40dc40` (also preserved on origin).
- Branch: `feature/layer009`; worktree: `/workspace/sites/layer009`.
- Implementation checkpoint: `fd6d9dcade186444574ce8c02e75a0e18c1169a3`.
- Four existing files change: `home.html` (module cache version), `js/desktop.js` (registration), `js/layout.js` (nine new independent IDs), `js/layer-placeholders.js` (remove only the restored IX placeholder).
- All other additions are scoped to `js/layer009-*.js`, `prototype/lattice-net-layer009/` and this documentation directory. No existing media, shared window manager, playback engine, music player or lighting implementation is edited.
- The original ChatGPT Site and the abandoned player visualization worktree are outside this change.

## Supplied material

The owner's `Layer_009_Complete_Package.zip` contains eight 1376 × 768 PNGs, the 21-page spoken transcript `Cosmic Censorship and the Uncontemplated Realm.pdf`, and the illustrated reference `Unseen_Forces.pdf`. The separate original recording is `Layer009Cosmic_Censorship_and_the_Uncontemplated_Realm 2.m4a`.

The recording is copied without conversion to `prototype/lattice-net-layer009/media/Layer_009_Cosmic_Censorship.m4a`: 26,157,431 bytes; AAC mono, 44.1 kHz; 2146.057868 seconds. FFprobe inspection and a complete FFmpeg decode passed. SHA-256 values are recorded in `asset-manifest.json`.

The runtime transcript preserves all 265 supplied dialogue turns and 5,876 spoken words. Existing local stable-ts/tiny.en forced alignment supplies timings for the unchanged native-audio synchronization engine. Explicit source speaker names are retained. One source turn, `Unknown [19:26]: Wow.`, is assigned to CREATURE as the other participant between LATTICE GIRL turns; this is the only inferred speaker assignment.

These are estimated alignment timings, not a complete human listening review. The export records 245 flagged words, including 200 zero-duration words. The last word ends at 2146.04 seconds. No new transcript passages were generated. The original spoken-transcript PDF is retained here.

## Design and behavior

- Monochrome pixel-art gemstone icon in FILES, labeled `LAYER // 009`, replacing only the missing Layer IX entry.
- Existing opening narrative, font scale, portraits, heart slider, Safari-sensitive gesture initialization, playback controls and transcript engine copied byte-for-byte from the accepted component.
- Existing selected-only loading preserved: standby documents prepare without fetching unselected recordings/transcripts/slides.
- Desktop slides use the artwork as the window; phone slides retain the accepted standard window frame and visible controls.
- Existing dragging, resizing, minimize/maximize/restore/close, alternating corners, seek-safe triggers, recall toggles and fresh 90-second lifetimes are reused.
- Supplied headers have no drawn control buttons. The existing Layer 004 local control treatment is reused. Slide 08's oversized archive title is preserved by placing its desktop controls in the blank right end of the Optical View 20 bar.

| Slide | Native recording time | Seconds |
| --- | --- | --- |
| 01 | 02:42 | 162 |
| 02 | 08:58 | 538 |
| 03 | 15:36 | 936 |
| 04 | 18:51 | 1131 |
| 05 | 23:11 | 1391 |
| 06 | 25:35 | 1535 |
| 07 | 27:31 | 1651 |
| 08 | 31:15 | 1875 |

Configuration is centralized in `js/layer009-slides.js`.

## Corner repair and complete counts

All eight supplied PNGs had a lower-right NotebookLM/Gemini badge. The small recorded corner patches remove it using the established matching-background/mirrored-edge method. Some badges intersected the slide count; the missing suffixes were reconstructed to complete `SLIDE 01 OF 08` through `SLIDE 08 OF 08`, with the appropriate light/dark footer ink.

An initial preview left three count labels incomplete. That was corrected before the implementation checkpoint. All eight complete footer strips were then visually inspected at full width and checked with OCR. No artwork pixels outside the recorded patch bounds change. Dimensions, complete count labels and patch/source hashes are recorded in `watermark-verification.json`. Full-size visual proof is retained in `/workspace/layer009-evidence/full-footers-current.png`.

## Approved simple animation

Slide 08 remains one normal slide window. A 12-frame, 2.88-second looping GIF adds a gentle glint to the existing gemstone facets/rays in Optical View 19 only. No new objects are added. All other image regions remain static across frames. The GIF is 764,782 bytes and uses the format's shared 256-colour palette; the repaired full-colour PNG remains available as a static fallback for reduced-motion preference. Verification is recorded in `gif-verification.json`.

## Verification

The GitHub site is buildless and has no root `package.json`; `npm run lint`, `npm run test:media` and a production build script are unavailable here. Existing archived Node tests run in an external harness with the existing installed test dependency. No packages or project configuration are introduced.

- Layer 009 targeted tests: **15 passed, 0 failed**.
- Seven targeted/regression suites: **99 passed, 4 failed** (103 total). The same four historical backup/v40/v43 snapshot assertions also fail against untouched current baseline d40dc40: **44 passed, 4 failed** in the baseline comparison. No test assertions were removed to conceal them.
- Chromium actual browser: **20 groups passed** at 1440 × 900 and 390 × 844, with real unmuted playback, advancing media time, synchronized text, all eight natural triggers, manual minimize/close/recall, first-slide maximize/restore, correct phone/native and desktop/artwork frames, and last-slide GIF loading. A real automatic close was observed after **89.99 seconds**. No JavaScript page errors.
- Linux WebKit actual browser: **10 groups passed** at 390 × 844 with real unmuted AAC playback, advancing media time, all eight natural triggers, close/minimize/recall, phone frames and GIF loading. This used a trusted mouse drag at phone viewport size; it is not a physical iPhone test.
- Initial Linux WebKit media failure was an execution sandbox restriction: `Could not create temp file /var/tmp/WebKit-Media-XXXXXX`. Granting temporary-file access to the test process allowed the unchanged application to pass. No application startup workaround was introduced.
- **300 existing window rectangles** at five work-area sizes remain identical to baseline; only the nine new application IDs are added.
- Supplementary Chromium checks confirm zero standby recording/transcript/slide requests, the static Slide 08 PNG under reduced motion, successful Reset/reconnection, and successful close/reopen/reconnection.
- GIF frame comparison confirms all regions outside the existing gemstone glint stay static. Corner comparisons confirm pixels outside each repair patch are identical to the source.
- Physical iPhone Safari and a complete human audio/transcript listen-through remain owner acceptance checks.

The test source is `layer009-presentation.test.mjs`. Raw results, browser screenshots, scripts, complete implementation diff, media hashes and rollback evidence are retained in `/workspace/layer009-evidence/`.

## Rollback

Before integration, main remains the protected baseline. After a non-fast-forward merge, reverse only this feature using `git revert -m 1 MERGE_COMMIT`, replacing `MERGE_COMMIT` with the exact Layer 009 integration commit recorded in the completion record. Push the resulting main commit through the existing GitHub Pages main/root workflow. This preserves history and all recovery tags; do not force-push or reset production.

The recovery tag identifies the exact complete pre-feature tree. A rollback rehearsal compares the inverse change's resulting tree with that baseline, independently of the untouched original ChatGPT Site.
