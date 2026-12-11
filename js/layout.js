export const clamp = (value, min, max) =>
  Math.max(min, Math.min(value, Math.max(min, max)));

export function fitRect(rect, area) {
  const width = clamp(rect.width, Math.min(180, area.width), area.width);
  const height = clamp(rect.height, Math.min(45, area.height), area.height);
  return {
    width,
    height,
    x: clamp(rect.x, 0, area.width - width),
    y: clamp(rect.y, 0, area.height - height),
  };
}

export function initialLayout(width, height) {
  const gap = 10;
  const monitorWidth = Math.max(1, Math.min(660, width - 8));
  const monitorHeight = Math.max(1, Math.min(430, height - 10));
  const creatureWidth = Math.max(1, Math.min(620, width - 24));
  const monitor = {
    x: Math.max(0, Math.floor((width - monitorWidth) / 2)),
    y: Math.max(0, Math.floor((height - monitorHeight) / 2)),
    width: monitorWidth,
    height: monitorHeight,
  };
  const utilities = {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, index) => [
      `lattice-slide-${String(index + 1).padStart(2, '0')}`,
      { ...monitor, x: clamp(monitor.x + index * gap, 0, width - monitor.width), y: clamp(monitor.y + index * gap, 0, height - monitor.height) },
    ])),
    monitor,
    "system-admin": { ...monitor },
    files: { ...monitor },
    "layer-restoration": { ...monitor, width: Math.min(320, monitor.width), height: Math.min(140, monitor.height) },
    "old-ways": { ...monitor, x: Math.max(0, Math.floor((width - creatureWidth) / 2)), width: creatureWidth },
    "system-whispers": { ...monitor, x: Math.max(0, Math.floor((width - creatureWidth) / 2)), width: creatureWidth },
    "lattice-net": {
      x: Math.max(0, (width - Math.min(1060, width - 8)) / 2), y: 5,
      width: Math.max(1, Math.min(1060, width - 8)), height: Math.max(1, height - 10),
    },
    "creature-identity": {
      ...monitor, x: Math.max(0, Math.floor((width - creatureWidth) / 2)),
      width: creatureWidth, y: monitor.y + monitor.height / 4, height: monitor.height / 2,
    },
  };
  // Independent second presentation; existing application geometry is unchanged.
  utilities["lattice-net-noah"] = { ...utilities["lattice-net"] };
  for (let index = 0; index < 8; index++) {
    const number = String(index + 1).padStart(2, '0');
    utilities[`noah-slide-${number}`] = { ...utilities[`lattice-slide-${number}`] };
  }
  // Independent Calendar layer; preserve every existing application rectangle.
  utilities["lattice-net-calendar"] = { ...utilities["lattice-net"] };
  for (let index = 0; index < 8; index++) {
    const number = String(index + 1).padStart(2, '0');
    utilities[`calendar-slide-${number}`] = { ...utilities[`lattice-slide-${number}`] };
  }
  // Independent Layer 004; existing presentation rectangles are preserved.
  utilities["lattice-net-layer004"] = { ...utilities["lattice-net"] };
  for (let index = 0; index < 8; index++) {
    const number = String(index + 1).padStart(2, "0");
    utilities[`layer004-slide-${number}`] = { ...utilities[`lattice-slide-${number}`] };
  }
  // Independent Layer 001; preserve existing presentation and slide geometry.
  utilities["lattice-net-layer001"] = { ...utilities["lattice-net"] };
  for (let index = 0; index < 8; index++) {
    const number = String(index + 1).padStart(2, "0");
    utilities[`layer001-slide-${number}`] = { ...utilities[`lattice-slide-${number}`] };
  }
  // Independent restored Layer 009; preserve all existing application geometry.
  utilities["lattice-net-layer009"] = { ...utilities["lattice-net"] };
  for (let index = 0; index < 8; index++) {
    const number = String(index + 1).padStart(2, "0");
    utilities[`layer009-slide-${number}`] = { ...utilities[`lattice-slide-${number}`] };
  }
  if (width < 650) {
    const base = {
      x: 4,
      y: 5,
      width: width - 8,
      height: Math.min(height - 10, 410),
    };
    const archiveLayout = Object.fromEntries(
      [
        "overview",
        "geometry",
        "entities",
        "egypt",
        "india",
        "greece",
        "east",
        "conclusion",
      ].map((id, i) => [
        id,
        {
          ...base,
          x: 4 + Math.min(i, 3) * 3,
          y: 5 + Math.min(i, 3) * 7,
          height:
            id === "overview"
              ? Math.min(210, height - 10)
              : id === "conclusion"
                ? Math.min(240, height - 10)
                : base.height,
        },
      ]),
    );
    return { ...utilities, ...archiveLayout };
  }
  const a = Math.floor(width * 0.335),
    b = Math.floor(width * 0.272),
    c = width - a - b - gap * 2;
  const yMap = Math.floor(height * 0.18),
    yIndia = Math.floor(height * 0.38),
    yBottom = Math.floor(height * 0.69),
    yConclusion = Math.floor(height * 0.89);
  return {
    ...utilities,
    overview: { x: 0, y: 0, width: a, height: yMap - gap },
    geometry: { x: 0, y: yMap, width: a, height: yBottom - yMap - gap },
    entities: { x: a + gap, y: 0, width: b, height: yIndia - gap },
    egypt: { x: a + b + gap * 2, y: 0, width: c, height: yIndia - gap },
    india: {
      x: a + gap,
      y: yIndia,
      width: width - a - gap,
      height: yBottom - yIndia - gap,
    },
    greece: {
      x: 0,
      y: yBottom,
      width: Math.floor(width * 0.43),
      height: yConclusion - yBottom - gap,
    },
    east: {
      x: Math.floor(width * 0.43) + gap,
      y: yBottom,
      width: width - Math.floor(width * 0.43) - gap,
      height: yConclusion - yBottom - gap,
    },
    conclusion: { x: 0, y: yConclusion, width, height: height - yConclusion },
  };
}
