# Original WAV music — implementation and next-day handoff

## Recovery and publication

Protected main-site baseline: `ea69d8b3af0db5e5bd3d6935f78c4d5e3720e446`.
Pushed recovery tag: `recovery/original-wavs-prechange-ea69d8b`.
Worktree: `/workspace/sites/original-wavs`; branch `feature/original-wavs`.
Main public URL remains https://lattice8844.github.io/ . The old ChatGPT Site remains unchanged.
Audio storage: https://github.com/LATTICE8844/lattice-original-audio ; published asset commit `a14bf2209c919bfd445974faee8960071089793b` and immutable version directory `/lattice-original-audio/v1/`.
Audio-area recovery tags: `recovery/before-original-wavs` and `recovery/original-wavs-v1`.

## Quality and hosting

The owner supplied seven original WAVs through the existing draft GitHub release. Original ZIP asset `855103227`, 821,784,432 bytes, remains a draft upload. Originals total 888,114,872 bytes (approximately 847 MiB). All are stereo, 32-bit floating point, at their original 44.1/48 kHz rates. Ordinary FLAC would require a numeric conversion; several masters also contain peaks above 1.0. Consequently no FLAC conversion, clipping, normalization, gain adjustment, resampling or re-encoding was performed.

The exact original WAV bytes are stored as 29 immutable pieces, each at most 32 MiB. This meets GitHub's 100 MiB file limit. A separate free GitHub Pages project keeps the approximately 847 MiB audio area below its own 1 GB site limit without consuming the presentation site's capacity. Every published piece was read back; reconstructed whole-file and PCM SHA-256 hashes match all seven originals. See public-audio-integrity.json and master-manifest.json. The original compressed files and their original waveform JSON remain untouched for rollback/compatibility.

Track assignments remain: 1 TEAR_OUT_THE_LIGHT; 2 OUT_THE_BASEMENT; 3 DRAG_ME; 4 JUMP_IN; 5 TIGHT_WITH_THE_KNOTS; 6 WOUNDED_HEALER; 7 ARE_YOU_THERE. Existing displayed names are retained.

## Delivery and unchanged behavior

Chromium uses standard HTTP byte-range responses through a narrowly scoped service worker. Only `/original-wav/*.wav` is intercepted; all other pages, presentations and network requests pass through. Media stays on the existing native audio element and live Web Audio analyser. Streaming starts without fetching the whole WAV first.

WebKit/Safari-compatible delivery uses an origin-private, disk-backed file cache in a dedicated worker. WAV bytes stream into the private cache without allocating a complete WAV ArrayBuffer on the main thread. Native File URLs feed the same existing audio element. The next song is prepared during playback. The first song is pinned for the Track 7 restart; inactive URLs/files are pruned. A completion marker prevents incomplete downloads from being used. Normal Pause/Stop retains the single next-song preparation to reduce waiting. Older browsers without the required storage/transport APIs use the unchanged compressed source rather than breaking playback.

The existing status line says `live waveform · original WAV` when an original is loaded. Original WAVs have separately generated 4096-point overview data; the live waveform algorithm and design are unchanged. Source preparation occurs before the native clear/load/source/load sequence. Asynchronous next-track readiness is awaited, with an intent counter preventing a late request from restarting music after Pause/Stop/close. Track 7 still stops on Track 1 and shows the existing warning. PLAY?/RUN? and unassigned bonus slots retain their behavior.

Only two pre-existing files changed: js/player.js and js/tracks.js. Every other one of the 181 baseline files, including all five presentations, their loading/heart-slider/Safari initialization, synchronization engines, audio, GIFs, slide artwork, timelines, windows and controls is byte-identical. No CSS, shared window manager, routing, dependencies, website visibility or existing main-site deployment settings changed.

## Verification saved

- Ten focused transport/cache tests passed (`node --test docs/original-wavs/original-wav.test.mjs`).
- Existing regression harness: 131 passed; two historical monitor/window-state tests failed identically on untouched baseline. No new failures. See both raw logs; these unrelated tests were not weakened or fixed.
- Chromium: all seven original songs played, sought correctly, moved the live waveform, froze it on Pause and cleared it on Stop. A native ended-event sequence, advanced using the actual seek control, ran 1–7, stopped on Track 1, exercised RUN?, PLAY? and bonus-slot safety. This is not a claim of listening through the entire album.
- The disk-backed file adapter was exercised on a Chromium phone viewport with the streaming path deliberately disabled. All seven original songs, waveform/seek/stop behavior and the native seven-track sequence passed. Both warning actions worked. The final bonus-button tap encountered Playwright's intentional aria-disabled guard; the raw result is retained, and a focused check uses the existing click handler to verify the no-op behavior instead of rerunning the album.
- All five presentations were then launched through FILES, including actual heart activation, native audio/time/text/GIF progression, seeking, slide image/close/recall, with no JavaScript page errors (12 browser check groups).
- Chromium icon readiness was 1.413 seconds before music and 0.458 seconds after music in the recorded local run. These are measurements, not network guarantees.
- `git diff --check` and syntax checks passed. This buildless GitHub root has no package.json/lint/test:media scripts; the archived Node/LinkeDOM harness was used without project configuration changes.

## Safari findings and tomorrow's follow-up — do not gloss over these

The initial streamed synthetic-WAV response crashed the Linux WebKit/GStreamer media path; a directly served original WAV decoded correctly. A complete in-memory ArrayBuffer/Blob approach played the first original but failed at the next large file. These failed trials are retained under `/workspace/lossless-audio-evidence/`; they are not the published Safari method. The implementation was changed to disk-backed files to avoid large main-thread allocations and enable caching across reloads.

The available Linux WebKit build lacks the window storage API required for the disk-backed adapter. It therefore keeps the working compressed files. This is not evidence of a failure on modern iPhone Safari, nor a claim that physical iPhone Safari was tested. The native float-WAV decoder and first-song WebKit playback were verified; the storage adapter and complete sequence were verified separately in a real Chromium browser using the phone/file path.

Owner testing tonight should check:
1. On actual iPhone Safari, open the music player and confirm the status says `original WAV` once loaded. If it stays on `audio signal`, record iOS version, private/normal mode and which track; do not assume it used the original.
2. Measure cold first-song wait, then reload/reopen to check the private file cache. Full-size originals require more data on the first visit; next-song preparation and persistent caching reduce later waits without changing quality.
3. Let tracks advance, seek, pause/resume and close/reopen; check the visible live waveform and final Track 7 warning.
4. Confirm the five presentations continue to feel normal on the actual phone. Their code/data was not altered.

Remaining optional work for the next session: physical-iPhone cold/warm tuning and storage/quota/private-mode behavior; memory profiling on older phones; a complete real-time album listen-through; additional repeated viewport/browser runs. Do not redo the already completed checks without a new failure. Do not silently convert floating point to integer FLAC to reduce sizes.

## Rollback

Revert the dedicated main-site feature commit and push main through the existing workflow. The exact feature/deployment SHA and successful revert rehearsal are in `/workspace/lossless-audio-evidence/` and the completion message. The baseline tag above retains the complete prior site. Keep the audio asset repo/source ZIP: restoring the old site does not require removing audio storage. The new service worker only handles new virtual WAV paths, so it does not intercept restored MP3/M4A sources. Clear this site's browser cache only if needed while investigating client caching; never reset Git history or force-push.

Complete task diff, raw tests/browser screenshots, audio source hashes, deployment receipts and tomorrow's items are retained in `/workspace/lossless-audio-evidence/`. No private credentials are included in these records.

Final focused file-cache check passed: disabled bonus slots do not interrupt the original Track 1, presentation icons were ready after music/reload in 0.34 seconds, and cached original Track 1 was ready after reload in 0.071 seconds.
