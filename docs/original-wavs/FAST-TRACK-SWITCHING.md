# WAV track switching, continuous sequencing and Safari background audio

Date: 9 December 2026. Public site: https://lattice8844.github.io/ .
Protected working baseline: `029ae957bfee063dc0942cd86c37690c578a76d5`.
Pushed recovery tag: `recovery/wav-switch-prechange-029ae957`.
Branch/worktree: `fix/wav-track-switching`, `/workspace/sites/wav-fast-switch`.

## Owner requirements and diagnosis

The owner confirmed original WAV quality, then reported long waits when jumping
between tracks. The former phone path waited for the complete selected 95–154 MB
WAV before enabling Play. Its bounded disk cache could also evict earlier songs.
The owner separately requires the next original to be prepared before the current
song ends, and music to remain audible when Safari is backgrounded. Quality must
remain unchanged; the existing player, waveform and presentations are protected.

## Exact changes

- `js/tracks.js` adds normal native original-WAV URLs for all seven existing
  assignments. Original compressed sources, waveform sources, titles and IDs stay.
- `js/original-wav-source.js` returns a native HTTP-range URL immediately for an
  unprepared selection. A completely prepared next song uses its existing private
  File/Blob URL synchronously. Arbitrary selection cancels redundant background
  preparation of the selected source; cancelled late results cannot create stale
  cached URLs. First/current/next cache bounds and original bytes remain intact.
- `js/original-wav-file-worker.js` marks background downloads as low priority.
- `js/player.js` starts preparation on `playing`, after the current song actually
  starts, so future downloads do not compete with its initial start. It prepares
  the complete next WAV and puts its waveform JSON in the existing waveform cache
  during playback. The existing media element, decoder, live analyser, waveform
  rendering, controls, next-track sequencing and Track 7 encounter are retained.
  Safari's feature-checked `navigator.audioSession.type = "playback"` is requested
  before creating/resuming the existing graph. Unsupported/rejected API access
  cannot prevent normal playback. No second player, silent audio, new permissions,
  recording, added controls, redesign or presentation changes were introduced.
- `docs/original-wavs/original-wav.test.mjs` adds focused regression coverage.
- This document records the correction and handoff.

## Original files and free native delivery

The original 32-bit floating-point stereo WAVs total 888,114,872 bytes. No sample
conversion, resampling, normalization, clipping or lossy encoding is performed.
GitHub Pages artifacts contain complete original WAVs, bypassing Git's 100 MB
source-file restriction while allowing normal native byte-range playback. Each
published source piece and whole WAV is checked against the approved SHA-256
manifest during the artifact build. Public beginning/end ranges are also compared
against the verified source pieces. Existing source pieces and compressed files
remain available for rollback.

The first combined artifact built and verified correctly but its deployment hit
GitHub's ten-minute timeout. A separate largest-file publication succeeded.
Two smaller free audio projects now contain the seven complete original WAVs:

- https://lattice8844.github.io/lattice-wav-streams/ : OUT_THE_BASEMENT, DRAG_ME,
  WOUNDED_HEALER (424,730,448 bytes).
- https://lattice8844.github.io/lattice-wav-streams-b/ : TEAR_OUT_THE_LIGHT,
  JUMP_IN, TIGHT_WITH_THE_KNOTS, ARE_YOU_THERE (463,384,424 bytes).

Each serves `v1/NAME.wav` and `integrity.json`. A source-commit change must identify
any changed publication selection: re-dispatching a different artifact under an
already published source SHA reused the earlier Pages deployment identity. The
fresh group-A source commit records its three-track selection. Successful build
status alone was not accepted as evidence; actual public manifests/ranges were
checked. The old `lattice-original-audio` piece project is unchanged and continues
to provide background preparation and rollback delivery. No paid service or new
website dependencies are involved. Main-site deployment settings are unchanged.

## Verification and truthful limits

Evidence directory: `/workspace/wav-switch-evidence/`.
Full main-site diff: `complete-implementation.diff`. Audio project diffs, raw CI
logs, actual public hashes/range checks, browser screenshots/results, preservation
proof, deployment receipts and exact final rollback command are retained there.

Focused tests cover exact ranges, source selection, completed next-file delivery,
late cancellation, waveform preparation, the same analyser graph and supported/
missing/rejected Audio Session APIs. The archived applicable regression harness
retains the two known baseline monitor/window-state failures. Its expected Track 1
object adds only the new source property, and historical read-only Git checks use
the preserved original repository. No assertions or tests were removed.

A real Chromium run played and sought all seven original tracks in an arbitrary
jump order, with moving live waveform, Pause/Stop and no JavaScript page errors.
The player became enabled in 0.024–0.181 seconds; observed time through clicking
Play and the first 0.2 seconds of audio was 0.311–2.647 seconds. These are cloud
browser observations, not a network or phone-speed guarantee. All five presentation
icons were ready after reload in 0.504 seconds.

A separate phone-viewport Chromium run disconnected the network at an actual
native Track 2 ending. The complete 138,240,816-byte next WAV and its waveform
were already prepared. Track 3 played unmuted from its File URL with the live
waveform; the next `playing` event followed `ended` by 28.4 ms. This proves no
network download was required at that tested transition; it is not a claim of
sample-accurate gapless mixing or an uninterrupted full-length album listen.

The complete accelerated native 1–7 sequence passed all six prepared transitions
(17.7–41.4 ms from native ended to playing), the final stop on Track 1 and both
Track 7 actions. Results are in `prepared-seven-track-result.json`. The tests allow
preparation to finish before seeking near each real media ending.

Final focused transport/cache/session suite: 18/18 passed. Applicable archived
regression suite: 107/109 passed; only the two previously reproduced historical
monitor/window-state failures remain. Raw unabridged results are preserved.

Initial remote browser attempts were made before publication and returned 404;
subsequent Chromium TLS testing required importing the Cloud environment's trusted
proxy CA within the browser test command. These failed attempts are retained and
not counted as passes. The Linux WebKit/GStreamer process exited while decoding
streamed floating-point WAVs; the former disk-backed path decoded them, and the
Chromium native/file transports are tested separately. No Linux-port workaround
was added to the website. Physical iPhone Safari stream/app-switch behavior is
still an owner verification item; emulation and mocked API tests do not establish
that it was tested on an iPhone.

Safari reference: https://developer.mozilla.org/en-US/docs/Web/API/AudioSession/type
uses the exact playback setting for music. Community context:
https://github.com/goldfire/howler.js/issues/1767 . The site does not use Howler
and no audio library was added. The setting is local, feature checked and applied
only through the existing music player's graph initialization.

## Preservation, rollback and follow-up

All five presentations, Safari-sensitive heart-slider startup, transcript engines,
GIFs, slides/timings, opening, desktop/window controls and waveform rendering files
remain byte-identical. The original ChatGPT Sites website remains untouched.

Revert the dedicated non-fast-forward main-site merge with
`git revert -m 1 <merge SHA>`, then push main through the existing Pages workflow.
The exact SHA/command and isolated rollback rehearsal are in the completion record.
Retain both native audio projects and the original source-piece project. Restoring
the protected baseline selects its former delivery without requiring deletion of
these assets or rewriting history.

Owner test after deployment: actual iPhone Safari, arbitrary jumps, normal music
advancement, and app switching while music is audible. Note iOS version and whether
the player says `original WAV` if any issue remains. A physical-device background
policy claim requires that real test. Additional uninterrupted album listening and
older-device quota/private-mode profiling can follow without repeating passed
checks unnecessarily.
