export { SLIDE_ART_STYLE, prepareSlideImage, mountSlideArt } from './noah-slide-art.js';

// Every supplied Layer 001 slide has its own drawn minimize/maximize/close controls.
export const SLIDE_CHROME = Array.from({ length: 8 }, () => ({
  width: 1376, height: 768, header: 36, drawnControls: true,
  controls: [[1251, 0, 34, 32], [1289, 0, 34, 32], [1327, 0, 34, 32]],
}));
