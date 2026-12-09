import {
  poleDiagram,
  pyramidDiagram,
  serpentDiagram,
  armillaryDiagram,
  eastDiagram,
} from "./diagrams.js";

export const APPS = {
  overview: {
    title: "overview.txt",
    task: "overview",
    contentClass: "overview-content",
    content: () =>
      "<p>A cross-cultural record of the northern sky shows Draco and its bright star Alpha Draconis (Thuban) marked the northern celestial pole in the ancient past.</p>",
  },
  geometry: {
    title: "pole_geometry.draco",
    task: "astronomy",
    contentClass: "geometry-content",
    content: poleDiagram,
  },
  entities: {
    title: "key_entities.txt",
    task: "key_entities",
    contentClass: "entities-content",
    content: () => `<ul class="archive-list">
    <li><strong>Draco</strong><small>- Circumpolar constellation</small></li>
    <li><strong>Alpha Draconis (Thuban)</strong><small>- Principal star in Draco</small><small>- Near the pole (~3rd millennium BCE)</small></li>
    <li><strong>Ancient Pole</strong><small>- Northern celestial pole position<br>&nbsp; in the ancient past</small></li></ul>`,
  },
  egypt: {
    title: "ancient_egypt/summary.txt",
    task: "egypt",
    contentClass: "egypt-content",
    content: () => `${pyramidDiagram()}<ul class="archive-list">
    <li><strong>Great Pyramid:</strong> precise alignments with northern celestial reference points.</li>
    <li><strong>Unas Pyramid Texts:</strong> links the king with imperishable (circumpolar) stars.</li>
    <li><strong>Senenmut Ceiling (TT353):</strong> constellations including foreleg, hippopotamus, and circumpolar processions.</li>
    <li><strong>Edfu Foundation Rite:</strong> “stretching the cord” to establish astronomical alignment (Meskhetyu).</li></ul>`,
  },
  india: {
    title: "purana_india/summary.txt",
    task: "purana_india",
    contentClass: "india-content",
    content: () => `${serpentDiagram()}<ul class="archive-list">
    <li><strong>Śiśumāra:</strong> cosmic celestial creature with body mapping stars.</li>
    <li><strong>Dhruva:</strong> steadfast polar star in Purānic tradition, linked to stability and cosmic order.</li>
    <li><strong>Domestic observations:</strong> ritual and household traditions referencing the polar star.</li>
    <li><strong>Thuban hypothesis:</strong> proposed identification of Thuban with Dhruva (interpretive).</li></ul>`,
  },
  greece: {
    title: "greco_roman/summary.txt",
    task: "greco_roman",
    contentClass: "greece-content",
    content: () => `${armillaryDiagram()}<ul class="archive-list">
    <li><strong>Eudoxus:</strong> places the Serpent (Draco) between the Bears.</li>
    <li><strong>Aratus:</strong> describes Draco with distinct star groupings.</li>
    <li><strong>Ptolemy:</strong> catalogs 31 stars in Draco within his astronomical tables.</li>
    <li><strong>Vitruvius:</strong> distinguishes the serpentine Draco from the Little Bear (the pole star of his time).</li></ul>`,
  },
  east: {
    title: "east_asia_mesopotamia/summary.txt",
    task: "east_asia",
    contentClass: "east-content",
    content: () => `${eastDiagram()}<ul class="archive-list">
    <li><strong>Confucian references:</strong> Analects 2.1 compares the stationary North Star to virtuous rule.</li>
    <li><strong>Han Dynasty:</strong> the celestial palace (Shiji 27) catalogs stars around the central heavenly pole.</li>
    <li><strong>Mesopotamia (MUL.APIN):</strong> lists constellations and stars, including circumpolar groups used for timekeeping and orientation.</li></ul>`,
  },
  conclusion: {
    title: "conclusion.txt",
    task: "conclusion",
    contentClass: "conclusion-content",
    content: () =>
      '<span class="conclusion-arrow" aria-hidden="true">&gt;</span><p>Identifying Draco as the ancient pole star provides the astronomical foundation for understanding how the northern sky changed over time and how different cultures preserved its memory. <span class="cursor" aria-hidden="true"></span></p>',
  },
  player: {
    title: "LATTICE GIRL / audio_player.exe",
    task: "LATTICE GIRL",
    contentClass: "player-content",
    className: "player-window",
    content: () => "",
  },
};
