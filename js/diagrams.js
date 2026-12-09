const svg = (viewBox, label, content) =>
  `<svg class="diagram" viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">${content}</svg>`;

export function poleDiagram() {
  const cx = 219,
    cy = 141;
  const circles = [18, 31, 45, 60, 79, 99, 123, 148, 172]
    .map((r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`)
    .join("");
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = (i * Math.PI) / 12;
    return `<path d="M${cx} ${cy}l${(174 * Math.cos(a)).toFixed(2)} ${(174 * Math.sin(a)).toFixed(2)}"/>`;
  }).join("");
  const stars = [
    [94, 55],
    [62, 85],
    [49, 124],
    [75, 153],
    [104, 162],
    [111, 198],
    [137, 211],
    [159, 223],
    [188, 193],
    [151, 171],
    [146, 130],
    [136, 87],
    [143, 49],
    [128, 44],
    [94, 55],
  ];
  const dust = Array.from(
    { length: 100 },
    (_, i) =>
      `<rect x="${18 + ((i * 83) % 351)}" y="${12 + ((i * 67) % 234)}" width="${i % 4 === 0 ? 1.2 : 0.6}" height="${i % 4 === 0 ? 1.2 : 0.6}" fill="currentColor" opacity="${i % 3 === 0 ? 0.7 : 0.35}"/>`,
  ).join("");
  return svg(
    "0 0 400 250",
    "Polar sky diagram showing Draco, the ancient north celestial pole, and Alpha Draconis (Thuban)",
    `
    <defs><filter id="star-glow"><feGaussianBlur stdDeviation="2"/></filter></defs>
    <g fill="none" stroke="currentColor" stroke-width=".55" opacity=".53">${circles}${rays}</g>
    <g fill="none" stroke="currentColor" stroke-width=".7" stroke-dasharray="1 4" opacity=".6"><circle cx="${cx}" cy="${cy}" r="158"/><circle cx="${cx}" cy="${cy}" r="115"/></g>
    ${dust}<polyline points="${stars.map((p) => p.join(",")).join(" ")}" stroke="#e2c5f9" stroke-width="1.1" fill="none"/>
    <g fill="#e9d6ff">${stars.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" filter="url(#star-glow)" opacity=".6"/><circle cx="${x}" cy="${y}" r="3.2"/>`).join("")}</g>
    <g stroke="#f1dfff" fill="none" stroke-width="1"><circle cx="${cx}" cy="${cy}" r="8"/><circle cx="${cx}" cy="${cy}" r="3.5"/><path d="M${cx - 14} ${cy}h28 M${cx} ${cy - 14}v28 M${cx + 3} ${cy - 7}l42-60"/></g>
    <text x="211" y="17" font-size="15">Ancient North</text><text x="211" y="34" font-size="15">Celestial Pole</text><text x="211" y="51" font-size="13">(ca. 3rd millennium BCE)</text>
    <text x="77" y="131" font-size="20">DRACO</text>
    <g fill="#e1b9ff"><circle cx="188" cy="193" r="10" filter="url(#star-glow)"/><path d="M188 179l2 12 11 2-11 2-2 12-2-12-11-2 11-2Z"/></g>
    <path d="M194 193l57-8" stroke="#eadd99" fill="none"/>
    <rect x="251" y="172" width="133" height="37" fill="#0b0711" stroke="#eadd99"/>
    <text x="317" y="187" text-anchor="middle" font-size="16" style="fill:#ede2a2">Alpha Draconis</text><text x="317" y="202" text-anchor="middle" font-size="16" style="fill:#ede2a2">(Thuban)</text>`,
  );
}

export function pyramidDiagram() {
  const rows = Array.from({ length: 30 }, (_, i) => {
    const y = 25 + i * 4.8;
    return `<path d="M0 ${y}h230"/>`;
  }).join("");
  const bricks = Array.from(
    { length: 140 },
    (_, i) =>
      `<path d="M${(i * 17) % 230} ${20 + Math.floor(i / 7) * 7}h${4 + (i % 9)}"/>`,
  ).join("");
  return svg(
    "0 0 230 195",
    "Dithered engraving of the Great Pyramid",
    `<defs><pattern id="pyramid-dither" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0h1v1H0zM2 2h1v1H2z" fill="currentColor"/></pattern><clipPath id="pyramid-clip"><path d="M13 169L137 26l85 143Z"/></clipPath></defs>
    <path d="M13 169L137 26l85 143Z" fill="url(#pyramid-dither)" stroke="currentColor" stroke-width="1.4"/>
    <path d="M137 26L158 169h64Z" fill="currentColor" opacity=".18"/><g clip-path="url(#pyramid-clip)" stroke="currentColor" fill="none" stroke-width=".6" opacity=".85">${rows}${bricks}</g>
    <path d="M137 26l21 143M12 173h212M8 177h218M17 181h196M30 185h173" stroke="currentColor" fill="none" stroke-width=".8"/>
    <path d="M65 168v-18l5-7 7 8v17m38 0v-13l6-6 8 6v13m48 0v-20l6-8 8 8v20" stroke="currentColor" stroke-width="2" fill="#0b0711"/>
    <g fill="#0b0711" stroke="currentColor" stroke-width=".6"><path d="M28 167v-15l6-5 8 3 4 17ZM89 167v-15l8-6 7 6v15ZM183 169v-12l10-8 13 6 3 14Z"/></g>`,
  );
}

export function serpentDiagram() {
  const path =
    "M174 19 C207 29 211 49 190 58 C170 67 140 43 108 43 C70 39 21 68 19 99 C17 133 55 151 96 128 C135 107 144 88 172 100 C204 113 205 139 178 146 C158 152 145 140 155 129";
  const spots = Array.from(
    { length: 65 },
    (_, i) =>
      `<path d="M${16 + ((i * 47) % 188)} ${39 + ((i * 37) % 110)}h${(i % 3) + 1}v2h-${(i % 3) + 1}z"/>`,
  ).join("");
  return svg(
    "0 0 230 170",
    "Celestial serpent Śiśumāra, its curved body marked with stars",
    `<defs><pattern id="serpent-dither" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0h1v1H0zM3 3h1v1H3z" fill="currentColor"/></pattern><mask id="serpent-mask"><path d="${path}" stroke="white" fill="none" stroke-width="22"/></mask></defs>
    <path d="${path}" stroke="currentColor" fill="none" stroke-width="26"/>
    <path d="${path}" stroke="#0b0711" fill="none" stroke-width="24"/>
    <path d="${path}" stroke="currentColor" fill="none" stroke-width=".7" stroke-dasharray="2 4"/>
    <g mask="url(#serpent-mask)" fill="currentColor"><path d="M0 0h230v170H0Z" fill="url(#serpent-dither)"/>${spots}</g>
    <g fill="none" stroke="currentColor" stroke-width="1"><path d="M174 19l-11-10 2 13 12 8 M104 46l-6-17-6-2-5 5 3 12 M78 65l1 12-14 11 11 3 14-12 3-12 M91 122l4 15-9 14 13-3 8-12-3-17 M158 100l2-12 8 1 4 13"/><path d="M175 24l7 4-1 4-8-2"/></g>
    <g fill="#f5e4ff">${[
      [30, 99],
      [48, 73],
      [70, 57],
      [103, 51],
      [130, 53],
      [155, 61],
      [178, 62],
      [189, 51],
      [58, 126],
      [88, 118],
      [109, 102],
      [144, 105],
      [171, 114],
      [187, 131],
      [168, 145],
      [42, 115],
    ]
      .map(
        ([x, y]) =>
          `<path d="M${x - 3} ${y}h6M${x} ${y - 3}v6" stroke="currentColor" stroke-width="1"/><rect x="${x - 1}" y="${y - 1}" width="2" height="2"/>`,
      )
      .join("")}</g>`,
  );
}

export function armillaryDiagram() {
  return svg(
    "0 0 165 173",
    "Engraving of an ancient armillary sphere",
    `<defs><pattern id="sphere-dither" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0h1v1H0Z" fill="currentColor"/></pattern></defs>
    <g stroke="currentColor" fill="none" stroke-width="1.4"><circle cx="79" cy="74" r="60"/><circle cx="79" cy="74" r="56"/><ellipse cx="79" cy="74" rx="25" ry="59" transform="rotate(-26 79 74)"/><ellipse cx="79" cy="74" rx="25" ry="59" transform="rotate(45 79 74)"/><ellipse cx="79" cy="74" rx="62" ry="17" transform="rotate(-26 79 74)"/><ellipse cx="79" cy="74" rx="63" ry="15" transform="rotate(-42 79 74)"/><path d="M36 29l88 91M47 122L113 8M51 131l7 19h43l10-22M75 133v18M83 133v18"/></g>
    <g fill="url(#sphere-dither)" stroke="currentColor" stroke-width=".8"><path d="M44 148h66v9H44Z M32 158h91v6H32Z M17 165h121v5H17Z"/><path d="M31 43l3-4 97 38-2 5Z M41 118l-4-3 87-83 3 4Z"/></g>
    <g stroke="currentColor" stroke-width=".7">${Array.from(
      { length: 36 },
      (_, i) => {
        const a = (i * Math.PI) / 18;
        return `<path d="M${79 + 55 * Math.cos(a)} ${74 + 55 * Math.sin(a)}l${4 * Math.cos(a)} ${4 * Math.sin(a)}"/>`;
      },
    ).join(
      "",
    )}</g><circle cx="79" cy="74" r="8" fill="#0b0711" stroke="currentColor"/><circle cx="79" cy="74" r="3" fill="currentColor"/>`,
  );
}

export function eastDiagram() {
  const glyphs = Array.from({ length: 55 }, (_, i) => {
    const x = 189 + (i % 5) * 11,
      y = 17 + Math.floor(i / 5) * 10;
    return `<path d="M${x} ${y}l6 1-4 4m1-5v6m-3-1 7-2"/>`;
  }).join("");
  return svg(
    "0 0 260 155",
    "Traditional East Asian pavilion and a Mesopotamian cuneiform tablet",
    `<defs><pattern id="roof-dither" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0v4M2 2v2" stroke="currentColor" stroke-width=".6"/></pattern></defs>
    <g stroke="currentColor" stroke-width="1" fill="#0b0711"><path d="M10 59c27 0 37-10 43-25h56c6 14 19 24 44 25l-7 6H20Z" fill="url(#roof-dither)"/><path d="M19 62c12 6 34 7 61 7s56-1 66-7M52 34v-6m56 6v-6M22 65v18m119-18v18M3 92c21-1 28-8 32-15h94c6 8 15 15 34 15l-6 7H9Z" fill="url(#roof-dither)"/><path d="M9 98c32 6 116 6 148 0M28 104v40m13-40v40m84-40v40m13-40v40M59 105v37m47-37v37M39 140h90M12 145h145M9 149h151M15 153h139"/><path d="M68 141v-21q11-12 22 0v21M47 111h9v18h-9zm62 0h9v18h-9z"/><path d="M182 10q26-9 56-1l9 10 2 105-8 17q-26 9-56 1l-9-11-1-104Z" fill="url(#roof-dither)"/><path d="M180 26h64M180 37h65M180 48h65M180 59h65M180 70h65M180 81h65M180 92h65M180 103h65M180 114h65M180 125h64M198 12v128M211 9v136M224 10v133M237 12v123" stroke-width=".6"/></g><g stroke="currentColor" stroke-width="1.2" fill="none">${glyphs}</g>`,
  );
}
