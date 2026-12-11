import { SLIDE_ART_STYLE as ORIGINAL_STYLE, prepareSlideImage as prepareOriginal, mountSlideArt as mountOriginal } from './noah-slide-art.js';
export function prepareSlideImage(document, src, options) {
  if (src?.endsWith('/slide-08.gif') && document.defaultView.matchMedia?.('(prefers-reduced-motion: reduce)').matches) src = src.replace(/\.gif$/, '.png');
  return prepareOriginal(document, src, options);
}

// Supplied Layer 009 headers have no drawn controls; reuse the accepted local affordances.
export const SLIDE_CHROME = Array.from({ length: 8 }, (_, i) => ({
  width: 1376, height: 768, header: i === 7 ? 112 : 36, drawnControls: false,
  controls: [[1251, i === 7 ? 82 : 0, 34, 28], [1289, i === 7 ? 82 : 0, 34, 28], [1327, i === 7 ? 82 : 0, 34, 28]],
}));
export const SLIDE_ART_STYLE = ORIGINAL_STYLE + `
.net-slide-window[data-layer009-controls] .window-action {
  color: var(--ink); background: var(--bg); box-shadow: inset 0 0 0 1px var(--line);
}
.net-slide-window[data-layer009-controls] .window-action::after {
  content: ''; display: block; position: absolute; inset: 20%; background: currentColor;
}
.net-slide-window[data-layer009-controls] [data-action="minimize"]::after { top: 65%; }
.net-slide-window[data-layer009-controls] [data-action="maximize"]::after {
  background: transparent; box-shadow: inset 0 0 0 1px currentColor;
}
.net-slide-window[data-layer009-controls] [data-action="close"]::after {
  clip-path: polygon(0 0,20% 0,50% 30%,80% 0,100% 0,100% 20%,70% 50%,100% 80%,100% 100%,80% 100%,50% 70%,20% 100%,0 100%,0 80%,30% 50%,0 20%);
}
`;
export function mountSlideArt(manager, win, asset, chrome) {
  if (!chrome.drawnControls) win.el.dataset.layer009Controls = '';
  const art = mountOriginal(manager, win, asset, chrome);
  const destroy = art.destroy;
  art.destroy = () => { delete win.el.dataset.layer009Controls; destroy(); };
  return art;
}
