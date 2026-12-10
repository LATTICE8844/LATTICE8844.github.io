// Local rendering of the encounter's own fictional UI only. No screen/media API.
const DIRECTIONS = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];
const pick = (items, random) => items[Math.floor(random() * items.length)];
const same = (a, b) => a.x === b.x && a.y === b.y;
const opposite = (a, b) => a.x === -b.x && a.y === -b.y;
const plus = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });

export function cellOutside(field, point) {
  const x = field.origin.x + point.x * field.cell;
  const y = field.origin.y + point.y * field.cell;
  const padding = field.padding || 0;
  return x + field.cell + padding <= 0 || y + field.cell + padding <= 0
    || x - padding >= field.viewport.width || y - padding >= field.viewport.height;
}

function exitPath(field, start, direction, length) {
  const path = [];
  let head = { ...start };
  // Extra straight steps carry the entire tail across the selected boundary.
  const limit = direction.x > 0 ? (field.viewport.width - field.origin.x) / field.cell + length + 2
    : direction.x < 0 ? -field.origin.x / field.cell - length - 2
    : direction.y > 0 ? (field.viewport.height - field.origin.y) / field.cell + length + 2
    : -field.origin.y / field.cell - length - 2;
  const remaining = Math.max(1, Math.ceil(direction.x ? (limit - head.x) / direction.x : (limit - head.y) / direction.y));
  for (let i = 0; i < remaining; i++) { head = plus(head, direction); path.push(head); }
  return path;
}

function trimAtDeparture(field, positions, path) {
  const body = positions.map(point => ({ ...point }));
  for (let step = 0; step < path.length; step++) {
    for (let i = body.length - 1; i > 0; i--) body[i] = body[i - 1];
    body[0] = path[step];
    if (body.every(point => cellOutside(field, point))) return path.slice(0, step + 1);
  }
  return path;
}

export function createSnakeField(rect, viewport, cell, random = Math.random, padding = 0, {
  pattern = null, durationScale = 1, extraDurationMs = 0,
} = {}) {
  const field = { origin: { x: rect.x, y: rect.y }, viewport: { ...viewport }, cell, padding, snakes: [] };
  const columns = Math.ceil(rect.width / cell), rows = Math.ceil(rect.height / cell);
  const scan = [];
  for (let y = 0; y < rows; y++) for (let index = 0; index < columns; index++) {
    scan.push({ x: y % 2 ? columns - index - 1 : index, y });
  }
  let offset = 0;
  while (offset < scan.length) {
    let size = Math.min(4 + Math.floor(random() * 11), scan.length - offset);
    if (scan.length - offset - size === 1) size++;
    const tiles = scan.slice(offset, offset + size);
    if (random() < .5) tiles.reverse();
    offset += size;
    const positions = tiles.map(point => ({ ...point }));
    let head = { ...positions[0] };
    let direction = positions.length > 1
      ? { x: head.x - positions[1].x, y: head.y - positions[1].y }
      : pick(DIRECTIONS, random);
    const path = [];
    let wandering = random() < .65 ? 2 + Math.floor(random() * 4) : 0;
    if (pattern === 2) wandering = Math.max(3, wandering);
    const legLength = Math.max(2, Math.floor(Math.min(viewport.width, viewport.height) / cell / (pattern === 2 ? 4 : 8)));
    for (let leg = 0; leg < wandering; leg++) {
      const options = DIRECTIONS.filter(candidate => !opposite(candidate, direction)
        && (leg === 0 || !same(candidate, direction))
        && !cellOutside(field, plus(head, candidate)));
      if (!options.length) break;
      direction = pick(options, random);
      const steps = 2 + Math.floor(random() * legLength);
      for (let step = 0; step < steps; step++) {
        const next = plus(head, direction);
        if (cellOutside(field, next)) break;
        head = next; path.push(head);
      }
    }
    // Alternating horizontal exits, vertical exits, then longer turning paths
    // with exits in all four directions. The shared/default encounter is intact.
    const index = field.snakes.length;
    const departure = pattern === 0 ? DIRECTIONS[index % 2 * 2]
      : pattern === 1 ? DIRECTIONS[1 + index % 2 * 2]
      : pattern === 2 ? DIRECTIONS[index % 4]
      : pick(DIRECTIONS.filter(candidate => !opposite(candidate, direction)), random);
    if (opposite(departure, direction)) {
      const turns = [{ x: -direction.y, y: direction.x }, { x: direction.y, y: -direction.x }];
      head = plus(head, turns.find(turn => !cellOutside(field, plus(head, turn))) || turns[0]);
      path.push(head);
    }
    path.push(...exitPath(field, head, departure, tiles.length));
    const straggler = field.snakes.length % 5 === 0;
    const deadline = (straggler ? 4000 + random() * 800 : 2050 + random() * 750) * durationScale + extraDurationMs;
    const departurePath = trimAtDeparture(field, positions, path);
    field.snakes.push({ tiles, positions, path: departurePath, departure, deadline, cursor: 0, startAt: 0,
      stepMs: deadline / Math.max(1, departurePath.length - 1), finished: false });
  }
  return field;
}

export function advanceSnakeField(field, elapsed) {
  for (const snake of field.snakes) {
    if (snake.finished) continue;
    const target = Math.min(snake.path.length, 1 + Math.floor(Math.max(0, elapsed - snake.startAt) / snake.stepMs));
    while (snake.cursor < target) {
      for (let i = snake.positions.length - 1; i > 0; i--) snake.positions[i] = { ...snake.positions[i - 1] };
      snake.positions[0] = snake.path[snake.cursor++];
    }
    snake.finished = snake.positions.every(point => cellOutside(field, point));
  }
  return field.snakes.every(snake => snake.finished);
}

export function resizeSnakeField(field, viewport, elapsed) {
  field.viewport = { ...viewport };
  for (const snake of field.snakes) {
    snake.finished = snake.positions.every(point => cellOutside(field, point));
    if (snake.finished) continue;
    const head = snake.positions[0], neck = snake.positions[1];
    const direction = neck ? { x: head.x - neck.x, y: head.y - neck.y } : snake.departure;
    const prefix = opposite(direction, snake.departure) ? [plus(head, { x: -direction.y, y: direction.x })] : [];
    snake.path = trimAtDeparture(field, snake.positions,
      [...prefix, ...exitPath(field, prefix.at(-1) || head, snake.departure, snake.positions.length)]);
    snake.cursor = 0;
    snake.startAt = elapsed;
    snake.stepMs = Math.max(1, snake.deadline - elapsed) / Math.max(1, snake.path.length - 1);
  }
}

function clip(context, bounds, root) {
  context.beginPath();
  context.rect(bounds.left - root.left, bounds.top - root.top, bounds.width, bounds.height);
  context.clip();
}

function paintBox(context, bounds, style, root) {
  const x = bounds.left - root.left, y = bounds.top - root.top;
  context.fillStyle = style.backgroundColor;
  if (style.backgroundColor && style.backgroundColor !== "transparent") context.fillRect(x, y, bounds.width, bounds.height);
  for (const [side, bx, by, width, height] of [
    ["Top", x, y, bounds.width, parseFloat(style.borderTopWidth)],
    ["Bottom", x, y + bounds.height - parseFloat(style.borderBottomWidth), bounds.width, parseFloat(style.borderBottomWidth)],
    ["Left", x, y, parseFloat(style.borderLeftWidth), bounds.height],
    ["Right", x + bounds.width - parseFloat(style.borderRightWidth), y, parseFloat(style.borderRightWidth), bounds.height],
  ]) {
    if (width > 0 && height > 0 && style[`border${side}Style`] !== "none") {
      context.fillStyle = style[`border${side}Color`];
      context.fillRect(bx, by, width, height);
    }
  }
}

export function paintCreatureWindow(element) {
  if (!element.classList.contains("creature-identity-window")) return null;
  const document = element.ownerDocument, view = document.defaultView;
  const bounds = element.getBoundingClientRect();
  if (!(bounds.width > 0 && bounds.height > 0) || !view.getComputedStyle || !document.createRange) return null;
  const image = document.createElement("canvas");
  const ratio = view.devicePixelRatio || 1;
  image.width = Math.ceil(bounds.width * ratio); image.height = Math.ceil(bounds.height * ratio);
  const context = image.getContext("2d");
  if (!context) return null;
  context.scale(ratio, ratio);
  const range = document.createRange();
  const nodes = [element, ...element.querySelectorAll("*")];
  for (const node of nodes) {
    const style = view.getComputedStyle(node), box = node.getBoundingClientRect();
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) continue;
    context.save();
    clip(context, bounds, bounds);
    // Respect the real scroll/clipping regions when the window is short or resized.
    for (let parent = node.parentElement; parent && element.contains(parent); parent = parent.parentElement) {
      const parentStyle = view.getComputedStyle(parent);
      if ([parentStyle.overflowX, parentStyle.overflowY].some(value => /auto|scroll|hidden|clip/.test(value))) {
        clip(context, parent.getBoundingClientRect(), bounds);
      }
    }
    context.globalAlpha = Number(style.opacity) || 1;
    paintBox(context, box, style, bounds);
    if (node.classList.contains("window-title-rule")) {
      // Preserve the original fine ruled title bar using its computed gradient stops.
      const gradient = style.backgroundImage || "";
      const color = [...gradient.matchAll(/rgba?\([^)]+\)/g)].at(-1)?.[0];
      const stops = [...gradient.matchAll(/([\d.]+)px/g)].map(match => Number(match[1]));
      const spacing = stops.at(-1), start = stops.at(-2);
      if (color && spacing > start && start >= 0) {
        context.fillStyle = color;
        for (let y = start; y < box.height; y += spacing) context.fillRect(box.left - bounds.left, box.top - bounds.top + y, box.width, spacing - start);
      }
    }
    if (node.matches('[data-action="maximize"]')) {
      const pseudo = view.getComputedStyle(node, "::before");
      const width = parseFloat(pseudo.width), height = parseFloat(pseudo.height);
      if (width > 0 && height > 0) paintBox(context, {
        left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height,
      }, pseudo, bounds);
    }
    context.font = `${style.fontStyle || "normal"} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    context.fillStyle = style.color;
    context.textBaseline = "alphabetic";
    const shadow = (style.textShadow || "").match(/(rgba?\([^)]+\))\s+([\d.-]+)px\s+([\d.-]+)px\s+([\d.-]+)px/);
    if (shadow) {
      context.shadowColor = shadow[1]; context.shadowOffsetX = Number(shadow[2]);
      context.shadowOffsetY = Number(shadow[3]); context.shadowBlur = Number(shadow[4]);
    }
    for (const text of node.childNodes) {
      if (text.nodeType !== 3 || !text.textContent.trim()) continue;
      for (let i = 0; i < text.textContent.length; i++) {
        const glyph = text.textContent[i];
        if (/\s/.test(glyph)) continue;
        range.setStart(text, i); range.setEnd(text, i + 1);
        const rect = range.getBoundingClientRect();
        const metrics = context.measureText(glyph), size = parseFloat(style.fontSize);
        const ascent = metrics.fontBoundingBoxAscent ?? size * .8;
        const descent = metrics.fontBoundingBoxDescent ?? size * .2;
        context.fillText(glyph, rect.left - bounds.left,
          rect.top - bounds.top + (rect.height - ascent - descent) / 2 + ascent);
      }
    }
    context.restore();
  }
  range.detach?.();
  const cell = Math.max(1, Math.round(parseFloat(view.getComputedStyle(element.querySelector(".creature-identity-message")).fontSize)));
  const frame = view.getComputedStyle(element);
  return { image, ratio, cell, background: frame.backgroundColor, edge: frame.borderTopColor,
    edgeWidth: parseFloat(frame.borderTopWidth),
    rect: { x: bounds.left, y: bounds.top, width: bounds.width, height: bounds.height } };
}

export function startSnakeDismissal(element, {
  onComplete, zIndex, random = Math.random,
  pattern = null, durationScale = 1, extraDurationMs = 0,
  render = paintCreatureWindow,
  requestFrame = callback => globalThis.requestAnimationFrame(callback),
  cancelFrame = id => globalThis.cancelAnimationFrame(id),
  now = () => globalThis.performance.now(),
} = {}) {
  const document = element.ownerDocument, view = document.defaultView;
  let snapshot;
  try { snapshot = render(element); } catch { return null; }
  if (!snapshot) return null;
  const canvas = document.createElement("canvas"), context = canvas.getContext("2d");
  if (!context) { snapshot.image.width = snapshot.image.height = 0; return null; }
  canvas.className = "system-admin-snakes";
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("inert", "");
  if (pattern !== null) canvas.dataset.snakePattern = String(pattern);
  canvas.style.zIndex = String(zIndex);
  const viewport = () => ({ width: view.innerWidth, height: view.innerHeight });
  const field = createSnakeField(snapshot.rect, viewport(), snapshot.cell, random, (snapshot.edgeWidth || 0) / 2,
    { pattern, durationScale, extraDurationMs });
  const started = now();
  let frame = null, done = false;
  function size() {
    canvas.width = Math.ceil(view.innerWidth * snapshot.ratio);
    canvas.height = Math.ceil(view.innerHeight * snapshot.ratio);
    context.setTransform(snapshot.ratio, 0, 0, snapshot.ratio, 0, 0);
    context.imageSmoothingEnabled = false;
  }
  function draw() {
    context.clearRect(0, 0, view.innerWidth, view.innerHeight);
    const cell = field.cell;
    for (const snake of field.snakes) {
      if (snake.finished) continue;
      snake.positions.forEach((point, i) => {
        const tile = snake.tiles[i];
        const width = Math.min(cell, snapshot.rect.width - tile.x * cell);
        const height = Math.min(cell, snapshot.rect.height - tile.y * cell);
        const x = field.origin.x + point.x * cell, y = field.origin.y + point.y * cell;
        if (snake.cursor && snapshot.background) {
          context.fillStyle = snapshot.background;
          context.fillRect(x, y, cell, cell);
        }
        context.drawImage(snapshot.image, tile.x * cell * snapshot.ratio, tile.y * cell * snapshot.ratio,
          width * snapshot.ratio, height * snapshot.ratio,
          x, y, width, height);
        if (snake.cursor && snapshot.edge && snapshot.edgeWidth > 0) {
          context.strokeStyle = snapshot.edge; context.lineWidth = snapshot.edgeWidth;
          context.strokeRect(x, y, cell, cell);
        }
      });
    }
  }
  const cancel = () => {
    if (done) return;
    done = true;
    cancelFrame(frame);
    canvas.remove();
    snapshot.image.width = snapshot.image.height = canvas.width = canvas.height = 0;
    onComplete?.();
  };
  const tick = () => {
    if (done) return;
    const complete = advanceSnakeField(field, now() - started);
    draw();
    if (complete) cancel();
    else frame = requestFrame(tick);
  };
  size(); document.body.append(canvas); draw();
  frame = requestFrame(tick);
  return { cancel, field, canvas, resize() {
    if (done) return;
    size(); resizeSnakeField(field, viewport(), now() - started); draw();
  } };
}
