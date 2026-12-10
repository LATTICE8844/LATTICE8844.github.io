import { openingSettings } from "./settings.js";
import { OpeningSequence, preloadFrames } from "./sequence.js?v=reliable-start-1";

const stage = document.querySelector(".opening-stage");
const status = document.querySelector(".opening-load-status");
const frames = [...document.querySelectorAll(".opening-art-frame")];

export const openingReady = (async () => {
  const dimensions = await preloadFrames(frames);
  if (dimensions.width !== openingSettings.artwork.width || dimensions.height !== openingSettings.artwork.height) throw new Error("Opening artwork dimensions must match the original-frame settings");
  const sequence = new OpeningSequence({
    stage,
    dialogue: document.querySelector(".opening-dialogue"),
    announcement: document.querySelector(".opening-announcement"),
    entrance: document.querySelector(".opening-entrance"),
  }, openingSettings);
  status.hidden = true;
  sequence.start();
  window.latticeOpening = sequence;
  window.addEventListener("pagehide", () => sequence.stop());
  window.addEventListener("pageshow", () => { if (!sequence.running) sequence.start(); });
  return sequence;
})().catch(error => {
  stage.dataset.phase = "asset-error";
  status.hidden = false;
  status.textContent = "The original opening images could not load. Reload, or enter LatticeOS.";
  document.querySelector(".opening-entrance").hidden = false;
  console.error("Opening image load failed:", error);
  return null;
});
