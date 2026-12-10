# Music playback follow-up

Baseline: 054e98793fd8b0336308fd365a906f4853a310c2.
Remote recovery tag: recovery/music-finish-prechange-054e987-20261210.
Isolated branch: fix/music-finish; worktree: /workspace/sites/music-finish.

Only player.js changes runtime behavior. Track-number buttons, including assigned
bonus slots, request playback as soon as their existing source is assigned,
before awaiting waveform data. Initial player opening and Track 7 completion
still load Track 1 without autoplay. Superseded playback rejection cannot pause
a newer selection. Unassigned bonus buttons remain harmless.

Presentation playback uses a native media element without a Web Audio graph.
Music retains its existing analyser and waveform. Its context now observes
statechange and document visibility, reasserts the existing playback audio
session, and attempts to resume an interrupted/suspended graph only while media
is neither paused nor ended. It creates no second player, graph or decoder and
does not restart paused media. This addresses a missing recovery path; the exact
physical iPhone silence cause has NOT been confirmed in this environment.
Physical Safari app-switch audibility remains an owner verification item.

Original WAV source selection, preparation/cache, sequence, waveforms, assets,
lighting and all presentations remain unchanged. No dependencies or UI changes.
21 targeted/media tests pass. A real Chromium run plays all seven original WAVs
in jumping order, using number clicks without an extra Play click. Unmuted media
time advances, live analyser values change, and seek/Pause/Stop pass. Existing
presentation readiness also passes. The test page disables only next-track
background preparation to avoid repeated complete WAV downloads; production
preparation is unchanged and its existing regression tests pass. Physical iPhone
and an uninterrupted full album listen were not performed.

The buildless root has no npm lint/media scripts; Node syntax, diff checks and
existing Node tests were used. Evidence and complete diff are retained in
/workspace/music-finish-evidence. The exact final merge SHA and tree-level
rollback rehearsal are stored there. Roll back only this change using:

git revert -m 1 <music-finish-merge-sha>
git push origin main

Verify the existing Pages workflow builds the revert SHA. Never reset or rewrite
production history. Original Sites hosting and presentation components untouched.
