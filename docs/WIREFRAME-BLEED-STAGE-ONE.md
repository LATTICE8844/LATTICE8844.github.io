# Wireframe note one: traces through stacked windows

Baseline: 181dcc9cdcd695c7228fd46d028d10e95028ed5b.
Recovery tag: recovery/wireframe-bleed-prechange-181dcc9.
Branch/worktree: fix/wireframe-bleed, /workspace/sites/wireframe-bleed.

All seven supplied reference screenshots were inspected. Main-page highlights
could escape above the isolated desktop stacking layer, while ordinary window
highlights were trapped inside their window's stacking context. Hit-test-based
visibility also culled fully covered windows.

Ordinary window point overlays now live in a fixed, pointer-transparent decorative
layer outside those stacking contexts. Only the existing compact gradient point
and faint trail are drawn; backgrounds, text and full border lines are not copied.
Covered but open windows continue contributing their traces. Hidden, minimized,
closed and offscreen windows do not. Host mutation, resize and viewport/scroll
listeners keep coordinates aligned without adding per-frame layout reads. All
added listeners and detached overlays are removed on destruction.

At the owner's added request each eligible minimized taskbar button receives
exactly one point. Restoring/closing removes that button's point. Existing FX OFF,
reduced-motion, visibility and stabilization guards remain in force. Presentation
parents and slide windows and their taskbar buttons remain excluded. No music
speed, envelope, brightness or count thresholds changed. Note two is deferred
until the owner reviews stage one.

Verification: 46 focused/current media tests passed. Chromium desktop and Linux
WebKit phone viewport each passed ten real browser checks. A controlled screenshot
confirmed actual orange pixels from a fully covered rear window over an opaque
foreground window, while hit testing still reaches the foreground window. Other
checks cover one minimized-button point, restore, move/maximize alignment, FX,
reduced motion, exclusions, close and complete teardown. Zero JS errors.
This is not physical iPhone verification. No audio/presentation source changed.

Full diff, raw tests, actual screenshots, deployment receipt and exact rollback
command are in /workspace/wireframe-bleed-evidence. Revert the stage-one merge
with git revert -m 1 <merge-sha>, then push main through the existing workflow.
A tree-level rollback rehearsal is retained before publishing.
