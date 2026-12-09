// Position the ordinary external link after the existing desktop utilities.
// No window, media, or encounter behavior is attached to this shortcut.
export function positionLegacyLink(desktop, previousIcon) {
  const link = desktop.querySelector("[data-legacy-site]");
  if (!link || !previousIcon) return null;
  const view = desktop.ownerDocument.defaultView;
  const admin = desktop.querySelector(".system-admin-icon") || previousIcon;
  const position = () => {
    const gap = (Number.parseFloat(view.getComputedStyle?.(previousIcon)?.fontSize) || 0) / 2;
    const left = previousIcon.offsetLeft + previousIcon.offsetWidth + gap;
    const fits = left + link.offsetWidth <= desktop.clientWidth;
    link.style.insetInlineStart = `${fits ? left : admin.offsetLeft}px`;
    link.style.insetBlockStart = `${previousIcon.offsetTop + (fits ? 0 : Math.max(previousIcon.offsetHeight, link.offsetHeight) + gap)}px`;
  };
  const observer = new view.ResizeObserver(position);
  for (const element of [desktop, admin, previousIcon, link]) observer.observe(element);
  position();
  return { destroy() { observer.disconnect(); } };
}
