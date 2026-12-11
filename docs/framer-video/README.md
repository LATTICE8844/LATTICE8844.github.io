# Framer film hosted on GitHub Releases

The owner's original film is served from GitHub Releases to the existing Framer player. The working Framer duplicate becomes the Old Ways destination. The original Framer site remains intact at https://lattice.framer.website/.

## Protected baseline

- GitHub site baseline: `f77af4a18c4401334e20677d12efbb85eab01029`.
- Recovery tag: `recovery/framer-video-prechange-f77af4a`, preserved on origin.
- Isolated branch: `feature/framer-video-source`; worktree: `/workspace/sites/framer-video-source`.
- Framer working copy: `VERSION1_LATTICE (copy) (copy 2)`; project ID `1014369043cf435cd7a43b8a38c016c3d660a2bbe4554146f0e23c550b7aa545`.
- Original component settings and all 38 code files were read and saved before editing. The Framer API key is outside the repository and is excluded from reports and archives.

## Video and limits

`changedpadsaddedjimvocalLATTICETERRORFULL.mp4`: **736,309,690 bytes (702.20 MiB)**; duration **1985.408 seconds (33:05)**; **1920 × 1080, 25 FPS**; H.264 High/yuv420p; AAC-LC stereo, 48 kHz; total bitrate 2,966,885 bits/s. The file already places playback metadata near its beginning. No conversion or recompression was performed.

SHA-256: `22bc682a07f3e5931cdb95ab69d4c73ec645a501dd5f298cc3be08ea0947fbf9`.

Stable video source:

https://github.com/LATTICE8844/LATTICE8844.github.io/releases/download/media-framer-video-test/changedpadsaddedjimvocalLATTICETERRORFULL.mp4

The MP4 is a release asset, not a Git-tracked file or part of the Pages deployment. GitHub documents a release-asset limit under 2 GiB and no fixed release download-bandwidth quota. Ordinary Git repository files are limited to 100 MiB; Pages has a 1 GB published-site limit and a soft 100 GB/month bandwidth limit. Those Pages storage/bandwidth limits are not the delivery path used for this release asset. Release hosting does not add adaptive streaming or a video-CDN service guarantee.

Official sources:

- https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases
- https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github
- https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits

Real implementations inspected: https://hiepvk.github.io/video.html (release-hosted MP4s, including a 508,736,047-byte video) and https://garacil.github.io/pizarra/video.html (native video element using a release MP4). Range requests returned HTTP 206. Actual Chromium playback and seeking also passed on the Pizarra example before testing the owner's film.

## Exact functional changes

The existing `FullscreenVideoPlayer.tsx` remains byte-identical. No controls, opening ripple, fullscreen handling, seeking, volume, resume storage, restart, watermark, dimensions or player logic were rewritten. All 38 Framer code-file contents remain unchanged.

Two explicitly stored `videoUrl` values were changed; inherited breakpoint instances yield four effective instances using the GitHub MP4. The preserved `videoFile` fallback and other control properties were retained. Original Bunny source URLs and node IDs are recorded in `source-rollback.json`.

The supplied duplicate differed from the current live site's phone layout: it hid the existing custom phone player and displayed an obsolete Bunny Stream iframe that returned a 404. The original live phone site already used the custom player. Two phone-only visibility flags restore that existing arrangement:

- Show existing custom phone player `KDWX91tIUmwW90ehku`.
- Hide obsolete Bunny embed wrapper `KDWX91tIUuzhIFRyx0`. Its 400px empty layout area is removed from the phone stack. The embed itself is retained inside that hidden wrapper for rollback.

Desktop and tablet layout settings are unchanged. No new player or replacement controls were introduced. The duplicate is publicly accessible at:

https://earlier-sphinx-756556.framer.app/

In the GitHub website, the sole runtime edit is `home.html`'s `data-legacy-url` value for THE OLD WAYS. The icon, Creature messages, ghost slider, phone slide-then-TAP interaction, new-tab handling and all other website code remain unchanged.

## Verification and limits

- FFprobe confirms the complete uploaded MP4's streams, duration and dimensions.
- A full FFmpeg decode of the complete 33:05 file completed with exit 0 and no warnings/errors, in 106.347 seconds. It wrote no output video.
- Chromium native-media checks passed for unmuted playback, seeks to 01:00, 10:00, 20:00 and 30:00, a real continuous minute, and normal ending. This run included an emulated 10 Mbps connection with 60 ms latency.
- The actual published Framer player passed desktop Chromium checks and phone-size Chromium/WebKit checks: its existing Play action, all four seek positions, continuous playback, close/resume and restart. Linux WebKit is a Safari-engine check, not a physical iPhone test.
- An early isolated WebKit stress test stalled once after successive seeks; a focused repeat passed. The actual Framer player subsequently passed the complete targeted sequence. The incident remains in the raw records; no universal Safari reliability claim is made.
- A Framer editor-bar localStorage warning was reproduced on the original site as well as the duplicate. No unrelated code was changed to suppress it. The actual WebKit player run recorded no page errors.
- The 21 existing Old Ways controller tests passed. Its local browser destination checks cover the desktop drag and the phone drag followed by a separate real tap.
- Physical iPhone Safari and a complete 33-minute wall-clock browser viewing session are not claimed. The complete-file decode is separate from the sampled real-time browser playback checks. Owner testing remains valuable for device-specific behavior.

The project's existing audio player, presentations, slide schedules, opening page, FX and shared window architecture are outside this diff. The GitHub root is buildless and has no `package.json`, lint or media-test npm scripts; existing tests were run from the original external test environment.

## Recovery

The original Framer website was not edited or unpublished. Both old Bunny CDN URLs already returned “Domain suspended or not configured” before this change; restoring a URL cannot reactivate that external service.

The Framer source-only rollback was rehearsed before publication. A complete targeted rehearsal also reverses this task's source and visibility changes while preserving unrelated current project data, then reapplies the verified final state. The source URL and visibility records in this directory allow the same inverse using the Framer API, or the values can be restored in the editor.

To reverse the GitHub site's destination update without rewriting history, run `git revert -m 1 MERGE_COMMIT` on a clean production main, then push main through the existing workflow. Replace `MERGE_COMMIT` with the exact integration commit in the completion record. Do not reset or force-push. The recovery tag identifies the entire pre-change site.

The uploaded video release is retained independently so rollback does not discard the owner's original MP4. Full Git diff, raw results, Framer settings backups and deployment receipts are preserved under `/workspace/research/framer-video-hosting/`; private credentials are excluded from distributable records.
