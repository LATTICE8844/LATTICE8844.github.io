import { installLayerPlaceholders } from './layer-placeholders.js?v=layer009-1';
import { APPS } from "./content.js";
import { WindowManager } from "./windows.js";
import { AudioPlayer } from "./player.js";
import { installSystemAdmin } from "./system-admin.js";
import { installFiles } from "./files.js";
import { installNoahPresentation } from "./noah-presentation.js";
import { installCalendarPresentation } from "./calendar-presentation.js";
import { installLayer004Presentation } from "./layer004-presentation.js";
import { installLayer001Presentation } from "./layer001-presentation.js";
import { installLayer009Presentation } from "./layer009-presentation.js";
import { positionLegacyLink } from "./legacy-site.js";
import { installLegacyEncounter } from "./legacy-encounter.js";
import { installSystemWhispers } from "./system-whispers.js";

const desktop = document.querySelector("#desktop");
let player = null;
const manager = new WindowManager(
  desktop,
  document.querySelector("#taskbar-windows"),
  APPS,
  (id, content) => {
    if (id === "player") player = new AudioPlayer(content);
  },
);

document.querySelectorAll("[data-open]").forEach((button) => {
  button.addEventListener("click", (event) =>
    manager.open(button.dataset.open, { keyboard: event.detail === 0 }),
  );
});

desktop.addEventListener("windowclosed", (event) => {
  if (event.detail.id === "player") player?.pause();
});

const initial =
  desktop.clientWidth < 650
    ? ["overview"]
    : [
        "overview",
        "geometry",
        "entities",
        "egypt",
        "india",
        "greece",
        "east",
        "conclusion",
      ];
initial.forEach((id) => manager.open(id, { quiet: true }));
manager.focus("overview");
const systemAdmin = installSystemAdmin(desktop, manager);
const files = installFiles(desktop, manager);
export const secondPresentation = installNoahPresentation(desktop, manager);
export const calendarPresentation = installCalendarPresentation(desktop, manager);
export const layer004Presentation = installLayer004Presentation(desktop, manager);
export const layer001Presentation = installLayer001Presentation(desktop, manager);
export const layer009Presentation = installLayer009Presentation(desktop, manager);
installLayerPlaceholders(desktop, manager);
positionLegacyLink(desktop, files.icon);
installLegacyEncounter(desktop, manager);
const systemWhispers = installSystemWhispers(desktop, manager);

const clock = document.querySelector("#system-clock");
function updateClock() {
  const now = new Date();
  clock.textContent = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "America/Chicago",
    hour12: false,
  }).format(now);
  clock.dateTime = now.toISOString();
  clock.title = "America/Chicago";
}
updateClock();
setInterval(updateClock, 1000);
document.fonts?.ready.then(() => manager.resize());

// Start optional presentation only after the original windows, launchers, media,
// and clock exist. An effects import failure cannot prevent desktop startup.
let immersion = null;
const immersionReady = import("./immersion.js")
  .then(({ startImmersion }) => {
    immersion = startImmersion(desktop, manager);
    return immersion;
  })
  .catch(error => {
    document.documentElement.dataset.effects = "off";
    const button = document.querySelector("[data-effects-toggle]");
    if (button) { button.textContent = "FX ERROR"; button.title = error.message; button.disabled = true; }
    console.error("LatticeOS effects failed to initialize:", error);
    return null;
  });

// Start standby downloads after normal desktop initialization preserves window stacking.
immersionReady.then(() => {
  for (const utility of [files, secondPresentation, calendarPresentation, layer004Presentation, layer001Presentation, layer009Presentation]) utility.prepare();
});

// Optional decoration reads the already-created music analyser; it never starts audio.
export const wireframeReady = immersionReady.then(active => active && import("./wireframe-lights.js?v=song-profiles-1")
  .then(({ installWireframeLights }) => installWireframeLights(desktop, manager, { readPlayer: () => player })))
  .catch(error => { console.warn("Wireframe lighting unavailable:", error); return null; });

export { manager, immersion, immersionReady, systemAdmin, files, systemWhispers };
