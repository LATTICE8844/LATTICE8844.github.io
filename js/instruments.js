// Decorative line instruments. Archive coordinates and source artwork stay intact.
export function wireframeCore() {
  return `<g fill="none" stroke="currentColor" stroke-width=".65">
    <path opacity=".3" d="M-54 0H54M0-39V39M-48-31h8m-8 0v8m96-8h-8m8 0v8m-96 54h8m-8 0v-8m96 8h-8m8 0v-8"/>
    <ellipse rx="40" ry="31" opacity=".65"/>
    <g class="signal-motion instrument-precession"><ellipse rx="47" ry="10"/><ellipse rx="47" ry="10" transform="rotate(32)" opacity=".45"/></g>
    <ellipse class="signal-motion instrument-meridian" rx="39" ry="31"/>
    <ellipse class="signal-motion instrument-meridian instrument-meridian-late" rx="39" ry="31"/>
    <ellipse class="signal-motion instrument-latitude" rx="40" ry="13" stroke-dasharray="1 3"/>
    <circle r="2" fill="currentColor" stroke="none"/>
  </g>`;
}

export function wireframeInstrument(className = "") {
  return `<svg class="signal-instrument ${className}" viewBox="-60 -44 120 88" aria-hidden="true" focusable="false">${wireframeCore()}</svg>`;
}
