# Original WAV track switching — 9 December 2026

Protected working baseline: `029ae957bfee063dc0942cd86c37690c578a76d5`.
Recovery tag: `recovery/wav-switch-prechange-029ae957`.
Branch/worktree: `fix/wav-track-switching`, `/workspace/sites/wav-fast-switch`.

The owner confirmed original WAV quality but reported unacceptable waits when
jumping between tracks. The earlier phone transport downloaded the complete
95–154 MB selected WAV before enabling Play. Its bounded disk cache also evicted
previously selected tracks. Keeping quality requires changing delivery, not
compressing or altering the masters.

The free asset project https://github.com/LATTICE8844/lattice-wav-streams uses
GitHub's supported Pages artifact workflow to publish ordinary complete WAV URLs.
The builder concatenates the existing immutable source pieces and checks every
piece and full-file SHA-256. All seven originals total 888,114,872 bytes, below
the project's 1 GB Pages limit. The WAVs live in the deployment artifact, so Git's
100 MB per-file restriction does not require full-file caching in the browser.
Source pieces and the former working delivery remain intact for rollback.

The seven track entries add `originalStreamSrc`. In secure contexts the local
source resolver returns that URL immediately. The existing native audio element
controls buffering, seeking and playback through ordinary HTTP byte ranges.
Background full-song disk downloads are skipped for these native sources.
The music player implementation, waveform/analyser, controls, Track 7 sequence,
all five presentations, their loading solution, heart-slider initialization,
audio/transcript timing, artwork, GIFs and other site assets remain unchanged.
Unsupported/insecure environments retain the pre-existing compressed fallback.

Verification and complete raw evidence are in `/workspace/wav-switch-evidence/`:

- 13/13 focused transport/source/configuration tests passed.
- Applicable archived regression tests: 107/109 passed; the same two historical
  monitor/window-state failures remain. The external harness's expected Track 1
  object adds only the new source property; its original historical Git context
  is supplied explicitly. No tests or assertions were removed.
- The initial all-archive run included missing historical fixtures/Git context
  and obsolete compressed-source expectations. Its unedited raw failures are
  retained, alongside the corrected applicable-harness invocation/results.
- All 211 baseline files were compared byte-for-byte. Only two existing runtime
  files, this documentation and the focused test are within the allowlist.
- Git diff and JavaScript syntax checks passed.

Deployment receipts, full diff, native public range/byte checks, measured browser
switching times and the final outcome are saved with the task evidence after
the audio deployment is available. Early remote browser attempts returned 404
while GitHub was still deploying and do not count as successful verification.
A local HTTP proxy test passed Chromium; the Linux WebKit process exited during
that proxy test. That result is retained. Physical iPhone Safari is an owner test,
not a claim inferred from desktop Chromium or phone viewport emulation.

Rollback: revert the dedicated non-fast-forward main-site merge using
`git revert -m 1 <merge SHA>`, then push main through the existing Pages workflow.
The exact SHA/command and isolated rollback rehearsal are in the completion
record. Keep both audio asset projects. Restoring the protected baseline selects
its existing WAV delivery without depending on the new streaming project.
The original ChatGPT Sites website remains untouched.
