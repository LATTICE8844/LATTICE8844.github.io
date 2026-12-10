# Song-specific Blood Orange lighting profiles

Protected baseline: `82dd710f86652fb975ef46060997a7ee9200eec8`.
Remote recovery tag: `recovery/song-profiles-prechange-82dd710`.
Branch/worktree: `feature/song-light-profiles`, `/workspace/sites/song-light-profiles`.
Public destination: https://lattice8844.github.io/ .

## What the feature does

Each of the seven existing songs has its own saved timeline. The song's native
`audio.currentTime` selects its intended intensity, builds, drops and strong
sections. Separate recorded sub-bass, bass, percussion and high-frequency accents
plus a bounded live-band reader add local variation. Different frequency ranges
no longer share one averaged trigger. The profile remains the main authority for
lighting; the existing audio element remains the sole playback authority.

The original quiet appearance and 30 CSS-pixel/second travel speed remain. Existing
blood-orange/violet colors and strongest Stage 3 limits remain. Live sub/bass
changes strengthen radius/halo; percussion changes point width/brightness; highs
extend the trail. Profile peaks leave modest headroom so accents do not become
invisible against a permanently saturated maximum. Values stay within the already
approved strongest Stage 3 appearance. Number of points still follows sustained
intensity: WebKit up to two, other engines up to three, taskbar buttons exactly one.
Window trace layering, dragging/resizing, FX OFF, Stabilize, reduced motion,
visibility handling, presentations, restoration messages and icon artwork remain.

## Actual source analysis

The original WAVs were streamed through memory and SHA-256 verified in full against
`original-wavs.json`. Nothing was re-encoded for playback or copied into the site.
The full recordings, not just selected snippets, were analysed. Stereo channel
powers were averaged, avoiding phase cancellation from summing channels to mono.
An offline 24kHz analysis copy uses a 4096-sample Hann window with a 512-sample hop
(about 21ms), giving substantially finer bass resolution and transient coverage
than the existing live reader. This does not change the player's FFT or graph.

Independent bands: sub-bass 20–60Hz, bass 60–250Hz, percussion body 150–600Hz,
percussion crack 1.5–6kHz, highs 6–11kHz. Each song/range gets its own percentile
reference. Smoothed loudness, low-band energy and percussion density form the
structural envelope. Body/crack changes supply percussion candidates; short peaks
are retained separately rather than lost in a broad average. These are acoustic
candidates, not instrument-stem separation or guaranteed identification of every
snare hit. Musical section labels are automatic estimates for owner listening
review, not manually verified descriptions. No owner-supplied timestamps required.

`assets/music-light-profiles.json` contains seven distinct maps, source hashes,
durations, 250ms structural frames, denser timestamped onset candidates and section
metadata. Integer values use a scale of 1000. Frame columns are intensity, sub,
bass, percussion and high; event kinds are sub, bass, percussion and high. Band
calibration dB values are relative to FFT magnitudes, not dBFS.

The generator is `docs/music-light-profiles/analyze.py`. Reproduce from this repo:

```sh
python docs/music-light-profiles/analyze.py --evidence /tmp/lattice-song-analysis
```

Offline tools used here: Python 3.12, NumPy 2.3.5, SciPy 1.17.0, FFmpeg 7.1.5.
They are not browser dependencies; no npm packages or configuration were added.
The generator reads the existing published originals in exact byte ranges and
fails on a size/hash mismatch. Keep generated profile data with the code backup;
raw audio is not duplicated in the profile asset. If an original recording changes,
regenerate its profile rather than applying the old map to a different edit.

## Runtime and preservation

`js/song-light-profiles.js` is a decorative read-only helper. JSON loads once at
low priority after the music player exists, never at page startup and never
awaited by Play/selection. All maps share one 446KB file (about 163KB gzip), with
no subsequent per-track request. Nothing decodes/analyzes entire songs in-browser.
Profile lookup follows currentTime directly, interpolates frames and reads only
recent accents. Seeking never replays missed events. Pause, mute, end, seek and
insufficient media readiness produce quiet output. Track changes and large seeks
reset live history. Data failure, unknown future tracks or duration mismatch use
the retained previous reactive implementation without stopping playback.

Live samples reuse the already-existing analyser and frequency buffer. No calls
to play/pause/seek/resume, no new audio nodes, recording, telemetry or network media
controller are introduced. `js/player.js`, delivery/cache/sequencing, waveforms,
track definitions and media bytes are untouched. Destroy aborts the optional data
load and releases profile references. The existing renderer uses the same bounded
SVG tiles; profile styles are computed on the existing ~80ms analysis cadence,
with no new per-frame layout reads or additional animation loop.

Changed paths are limited to the helper/data/generator/test/documentation,
wireframe integration and the two cache-version entry URLs. The original Sites
copy, public repository visibility and deployment configuration are unchanged.

## Verification and records

Commands: `node --test docs/song-light-profiles.test.mjs
 docs/traveling-wireframe.test.mjs docs/music-finish.test.mjs
 docs/original-wavs/original-wav.test.mjs`, `node --check` on both lighting modules,
`git diff --check`, and `git diff --name-only main` before integration.
54 focused/current-media tests passed. The buildless GitHub root has no package.json,
lint or test:media script; no configuration was added to manufacture these commands.

Actual Chromium played all seven original WAVs, selected via the existing buttons,
and sought to automatically selected restrained/strong passages. Every profile
matched the correct native clock and showed stronger geometry in strong sections.
Pause/resume and paused seeks passed; one profile data request served all tracks.
Destruction of the lighting controller did not stop actual playback. The test page
only disabled next-track whole-file background preparation to avoid repeated full
WAV downloads; production preparation is unchanged and its regression checks pass.
This is sampled playback, not an uninterrupted full-album listen.

Existing window, button, pixel, FX, reduced-motion and exclusion browser checks
passed in Chromium and Linux WebKit. Separate WebKit controlled-clock checks
verified low/high profile output, pause, FX and the two-point cap without decoding
these floating-point WAVs in the Linux port. Physical iPhone Safari was not tested.
A paired software WebKit sample with 11 visible surfaces measured median 27ms at
the protected baseline and 29ms with profiles (p95 46/52ms). This short cloud sample
is not a physical Safari performance guarantee. No tile size increase was added.

Full analysis receipts, source hashes, per-song summaries, a seven-song map figure,
actual screenshots, browser scripts/results, raw tests, full Git diff, deployment
receipt and rollback proof are in `/workspace/song-light-profiles-evidence/` and
saved with the recovery records. Original historical failures are not altered.

Research context: [Joe Sullivan](https://joesul.li/van/beat-detection-using-web-audio/),
[Felix Turner](https://www.airtightinteractive.com/2013/10/making-audio-reactive-visuals/),
[Charles Cliffe](https://github.com/cjcliffe/beatdetektor), and
[Jared Wuliger's forum description](https://discourse.threejs.org/t/98177).
No third-party runtime or source code was copied from these examples.

## Rollback

A non-fast-forward merge preserves a clean inverse. The completion record gives
its exact SHA and a tree-level rehearsal proving the inverse restores the baseline.
To undo only this feature without rewriting history:

```sh
git revert -m 1 <song-profile-merge-sha>
git push origin main
```

Verify the existing GitHub Pages workflow builds the revert SHA and check the
public files. Preserve the remote recovery tag and original baseline commit.
