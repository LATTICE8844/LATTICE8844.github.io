// Add a deployed audio URL to any slot's `src` to make it available to every visitor.
// Audio is supplied by the site owner. Visitors cannot upload or replace it.
// All durations and waveforms are read from the actual audio, never simulated.
export const TRACKS = [
  {
    id: 1,
    title: "tearouthelight",
    src: "./assets/tearouthelight.mp3", originalSrc: "./original-wav/TEAR_OUT_THE_LIGHT.wav", originalStreamSrc: "/lattice-wav-streams-b/v1/TEAR_OUT_THE_LIGHT.wav", originalWaveformSrc: "./assets/TEAR_OUT_THE_LIGHT.original-waveform.json",
    waveformSrc: "./assets/tearouthelight.waveform.json",
    artist: "LATTICE GIRL",
  },
  { id: 2, title: "OUT_THE_BASEMENT", src: "./assets/OUT_THE_BASEMENT.m4a", originalSrc: "./original-wav/OUT_THE_BASEMENT.wav", originalStreamSrc: "/lattice-wav-streams/v1/OUT_THE_BASEMENT.wav", originalWaveformSrc: "./assets/OUT_THE_BASEMENT.original-waveform.json", waveformSrc: "./assets/OUT_THE_BASEMENT.waveform.json", artist: "LATTICE GIRL" },
  { id: 3, title: "DRAG_ME", src: "./assets/DRAG_ME.m4a", originalSrc: "./original-wav/DRAG_ME.wav", originalStreamSrc: "/lattice-wav-streams/v1/DRAG_ME.wav", originalWaveformSrc: "./assets/DRAG_ME.original-waveform.json", waveformSrc: "./assets/DRAG_ME.waveform.json", artist: "LATTICE GIRL" },
  { id: 4, title: "JUMP_IN", src: "./assets/JUMP_IN.m4a", originalSrc: "./original-wav/JUMP_IN.wav", originalStreamSrc: "/lattice-wav-streams-b/v1/JUMP_IN.wav", originalWaveformSrc: "./assets/JUMP_IN.original-waveform.json", waveformSrc: "./assets/JUMP_IN.waveform.json", artist: "LATTICE GIRL" },
  { id: 5, title: "TIGHT_WITH_THE_KNOTS", src: "./assets/TIGHT_WITH_THE_KNOTS.m4a", originalSrc: "./original-wav/TIGHT_WITH_THE_KNOTS.wav", originalStreamSrc: "/lattice-wav-streams-b/v1/TIGHT_WITH_THE_KNOTS.wav", originalWaveformSrc: "./assets/TIGHT_WITH_THE_KNOTS.original-waveform.json", waveformSrc: "./assets/TIGHT_WITH_THE_KNOTS.waveform.json", artist: "LATTICE GIRL" },
  { id: 6, title: "WOUNDED_HEALER", src: "./assets/WOUNDED_HEALER.m4a", originalSrc: "./original-wav/WOUNDED_HEALER.wav", originalStreamSrc: "/lattice-wav-streams/v1/WOUNDED_HEALER.wav", originalWaveformSrc: "./assets/WOUNDED_HEALER.original-waveform.json", waveformSrc: "./assets/WOUNDED_HEALER.waveform.json", artist: "LATTICE GIRL" },
  { id: 7, title: "ARE_YOU_THERE", src: "./assets/ARE_YOU_THERE.m4a", originalSrc: "./original-wav/ARE_YOU_THERE.wav", originalStreamSrc: "/lattice-wav-streams-b/v1/ARE_YOU_THERE.wav", originalWaveformSrc: "./assets/ARE_YOU_THERE.original-waveform.json", waveformSrc: "./assets/ARE_YOU_THERE.waveform.json", artist: "LATTICE GIRL" },
];

// Revealed by PLAY? after Track 7. Assign src (and optionally waveformSrc)
// here when the owner supplies the bonus recordings; no placeholder audio.
export const BONUS_TRACKS = [
  { id: 8, title: "Track 8", src: null, waveformSrc: null, artist: "LATTICE GIRL" },
  { id: 9, title: "Track 9", src: null, waveformSrc: null, artist: "LATTICE GIRL" },
  { id: 10, title: "Track 10", src: null, waveformSrc: null, artist: "LATTICE GIRL" },
  { id: 11, title: "Track 11", src: null, waveformSrc: null, artist: "LATTICE GIRL" },
  { id: 12, title: "Track 12", src: null, waveformSrc: null, artist: "LATTICE GIRL" },
];
