// Add a deployed audio URL to any slot's `src` to make it available to every visitor.
// Audio is supplied by the site owner. Visitors cannot upload or replace it.
// All durations and waveforms are read from the actual audio, never simulated.
export const TRACKS = [
  {
    id: 1,
    title: "tearouthelight",
    src: "./assets/tearouthelight.mp3",
    waveformSrc: "./assets/tearouthelight.waveform.json",
    artist: "LATTICE GIRL",
  },
  { id: 2, title: "OUT_THE_BASEMENT", src: "./assets/OUT_THE_BASEMENT.m4a", waveformSrc: "./assets/OUT_THE_BASEMENT.waveform.json", artist: "LATTICE GIRL" },
  { id: 3, title: "DRAG_ME", src: "./assets/DRAG_ME.m4a", waveformSrc: "./assets/DRAG_ME.waveform.json", artist: "LATTICE GIRL" },
  { id: 4, title: "JUMP_IN", src: "./assets/JUMP_IN.m4a", waveformSrc: "./assets/JUMP_IN.waveform.json", artist: "LATTICE GIRL" },
  { id: 5, title: "TIGHT_WITH_THE_KNOTS", src: "./assets/TIGHT_WITH_THE_KNOTS.m4a", waveformSrc: "./assets/TIGHT_WITH_THE_KNOTS.waveform.json", artist: "LATTICE GIRL" },
  { id: 6, title: "WOUNDED_HEALER", src: "./assets/WOUNDED_HEALER.m4a", waveformSrc: "./assets/WOUNDED_HEALER.waveform.json", artist: "LATTICE GIRL" },
  { id: 7, title: "ARE_YOU_THERE", src: "./assets/ARE_YOU_THERE.m4a", waveformSrc: "./assets/ARE_YOU_THERE.waveform.json", artist: "LATTICE GIRL" },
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
