// Archive presentation only. The player, portrait, media graph and Creature are excluded.
const ARCHIVE = new Set(["overview", "geometry", "entities", "egypt", "india", "greece", "east", "conclusion"]);
const windows = new WeakMap();
let sequence = 0;

function animateExistingGeometry(id, content) {
  const added = [];
  const wraps = [];
  const mark = (node, name) => {
    if (!node) return;
    const before = node.getAttribute("class");
    node.classList.add(name);
    added.push({ node, before });
  };
  const svg = content.querySelector("svg.diagram");
  if (id === "geometry" && svg) {
    const groups = [...svg.children].filter(node => node.localName === "g");
    mark(groups[0], "archive-sky-grid");
    mark(groups[1], "archive-sky-dashes");
  }
  if (id === "greece" && svg) {
    for (const [index, ellipse] of [...svg.querySelectorAll("ellipse")].entries()) {
      const wrapper = content.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "g");
      wrapper.setAttribute("class", `archive-sphere-ring archive-sphere-ring-${index % 2}`);
      ellipse.parentNode.insertBefore(wrapper, ellipse);
      wrapper.append(ellipse);
      wraps.push({ wrapper, ellipse });
    }
  }
  return () => {
    for (const { wrapper, ellipse } of wraps) wrapper.replaceWith(ellipse);
    for (const { node, before } of added) {
      if (before === null) node.removeAttribute("class");
      else node.setAttribute("class", before);
    }
  };
}

function passiveCopy(content, prefix) {
  const copy = content.cloneNode(true);
  copy.removeAttribute("id");
  copy.removeAttribute("data-signal-surface");
  copy.classList.add("archive-signal-copy");
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("inert", "");
  for (const node of copy.querySelectorAll("[data-signal-surface]")) node.removeAttribute("data-signal-surface");
  for (const node of copy.querySelectorAll("script,button,input,select,textarea,audio,video,canvas")) node.remove();
  const ids = new Map();
  for (const node of copy.querySelectorAll("[id]")) {
    const before = node.id;
    node.id = prefix + before;
    ids.set(before, node.id);
  }
  for (const node of copy.querySelectorAll("*")) {
    for (const attribute of [...node.attributes]) {
      let value = attribute.value.replace(/url\(\s*#([^\s)]+)\s*\)/g, (match, id) => ids.has(id) ? `url(#${ids.get(id)})` : match);
      if ((attribute.name === "href" || attribute.name === "xlink:href") && value.startsWith("#") && ids.has(value.slice(1))) value = "#" + ids.get(value.slice(1));
      if (value !== attribute.value) node.setAttribute(attribute.name, value);
    }
  }
  return copy;
}

export function decorateArchiveWindow(id, content) {
  if (!ARCHIVE.has(id) || windows.has(content)) return;
  const document = content.ownerDocument;
  const window = content.closest(".app-window");
  if (!window) return;
  const restoreGeometry = animateExistingGeometry(id, content);
  const copies = Array.from({ length: 5 }, (_, index) => passiveCopy(content, `echo-${++sequence}-${index}-`));
  const layers = copies.map((copy, index) => {
    const layer = document.createElement("div");
    layer.className = `archive-signal-echo archive-signal-echo-${index + 1}`;
    layer.setAttribute("aria-hidden", "true");
    layer.setAttribute("inert", "");
    layer.append(copy);
    content.append(layer);
    return layer;
  });
  const frame = document.createElement("span");
  frame.className = "archive-signal-frame";
  frame.setAttribute("aria-hidden", "true");
  window.append(frame);
  window.classList.add("archive-signal-window");
  content.classList.add("archive-signal-content");
  content.setAttribute("data-signal-surface", "");
  windows.set(content, { window, layers, copies, frame, restoreGeometry });
}

// Do not spend a complete cycle glitching a window hidden behind another window.
export function archiveWindowIsExposed(content) {
  if (content.closest("[hidden]")) return false;
  const document = content.ownerDocument;
  if (typeof document.elementFromPoint !== "function") return true;
  const rect = content.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  const left = Math.max(0, rect.left), right = Math.min(width, rect.right);
  const top = Math.max(0, rect.top), bottom = Math.min(height, rect.bottom);
  if (right - left < 12 || bottom - top < 12) return false;
  const window = content.closest(".app-window");
  for (const x of [.15, .5, .85]) {
    for (const y of [.15, .5, .85]) {
      const hit = document.elementFromPoint(left + (right - left) * x, top + (bottom - top) * y);
      if (hit && window.contains(hit)) return true;
    }
  }
  return false;
}

export function beginArchiveDisturbance(content, pattern = 0) {
  const record = windows.get(content);
  if (!record) return;
  for (let i = 0; i < record.layers.length; i++) {
    record.layers[i].style.top = `${content.scrollTop || 0}px`;
    record.layers[i].style.height = content.clientHeight ? `${content.clientHeight}px` : "100%";
    record.copies[i].scrollTop = content.scrollTop || 0;
  }
  record.window.classList.add("archive-signal-fault");
  record.window.dataset.signalPattern = String(pattern);
  content.classList.add("is-signal-fault");
}

export function endArchiveDisturbance(content) {
  const record = windows.get(content);
  record?.window.classList.remove("archive-signal-fault");
  if (record) delete record.window.dataset.signalPattern;
  content.classList.remove("is-signal-fault");
}

export function restoreArchiveWindow(content) {
  const record = windows.get(content);
  if (!record) return;
  endArchiveDisturbance(content);
  for (const layer of record.layers) layer.remove();
  record.frame.remove();
  record.restoreGeometry();
  record.window.classList.remove("archive-signal-window");
  content.classList.remove("archive-signal-content");
  content.removeAttribute("data-signal-surface");
  windows.delete(content);
}
