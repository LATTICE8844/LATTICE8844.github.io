// Change these values and refresh /opening/ to replay. No build is required.
export const openingSettings = {
  artwork: { width: 1448, height: 1086 },
  water: {
    frameMs: 800,
    // Hold the character and borders fixed despite small differences between PNGs.
    motionRegion: [[0.184,0.638],[0.336,0.638],[0.336,0.714],[0.655,0.714],[0.655,0.638],[0.818,0.638],[0.818,0.842],[0.326,0.842],[0.326,0.802],[0.208,0.802],[0.208,0.842],[0.184,0.842]],
  },
  dialogue: {
    initialDelayMs: 1800,
    // Fractions of the artwork, not the browser viewport. Verify against originals.
    area: { left: 0.21875, top: 0.862, width: 0.5625, height: 0.112 },
    fontPx: 52,
    lineHeight: 1.08,
    messages: [
      { text: "Creature We Have Lost Lattice", lineBreakAfter: 16, typingMs: 105, holdMs: 3200, pauseAfterMs: 1800 },
      { text: "They Have Recovered The Magnetic Data Cassette Tape", lineBreakAfter: 23, typingMs: 85, holdMs: 0, pauseAfterMs: 0 },
    ],
  },
  entrance: {
    delayMs: 350,
    pulseMs: 3800,
    glowPx: 18,
    glowOpacity: 0.72,
    href: "/home.html",
  },
};
