import { startSnakeDismissal } from "./admin-snakes.js?v=snake-variants-1";

// Only missing layers; Canaan/Noah and existing 001/004/006 remain untouched.
export function installLayerPlaceholders(desktop, manager) {
  const id = 'layer-restoration';
  const missing = [[0,'N'],[2,'II'],[3,'III'],[5,'V'],[7,'VII'],[8,'VIII'],[9,'IX']];
  // Same 48x64 silhouette and squared two-pixel linework as FILES artwork.
  const glyphs = {
    I:['111','010','010','010','010','010','010','010','010','010','111'],
    V:['10001','10001','10001','10001','10001','10001','01010','01010','01010','00100','00100'],
    X:['10001','10001','01010','01010','00100','00100','00100','01010','01010','10001','10001'],
    N:['10001','11001','11001','11001','10101','10101','10101','10011','10011','10011','10001'],
  };
  const icon = roman => {
    const width = [...roman].reduce((sum, letter) => sum + glyphs[letter][0].length * 2 + 2, -2);
    let x = (48 - width) / 2, cells = '';
    for (const letter of roman) {
      glyphs[letter].forEach((row,y) => [...row].forEach((bit,column) => {
        if (bit === '1') cells += `<rect x="${x+column*2}" y="${20+y*2}" width="2" height="2"/>`;
      }));
      x += glyphs[letter][0].length * 2 + 2;
    }
    return `<svg viewBox="0 0 48 64" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor"><path fill-rule="evenodd" d="M6 6h36v4h4v44h-4v4H6v-4H2V10h4zm2 4v2H6v40h2v2h32v-2h2V12h-2v-2z"/><path d="M10 14h28v2H10zm0 32h28v2H10z"/>${cells}</svg>`;
  };
  const content = manager.apps.files.content;
  manager.apps.files.content = () => content() + missing.map(([number,roman]) => `<button type="button" class="desktop-icon files-disk" data-layer-pending="${number}" aria-label="Layer ${String(number).padStart(3,'0')} restoration underway">${icon(roman)}<span>LAYER // ${String(number).padStart(3,'0')}</span></button>`).join('');
  manager.apps[id] = {
    title:'THE SYSTEM BUGS', task:'THE SYSTEM BUGS',
    className:'creature-identity-window restoration-window',
    contentClass:'creature-identity-content',
    content:()=>'<p class="creature-identity-message restoration-message" role="status">Restoration Underway</p>',
  };
  const document = desktop.ownerDocument, view = document.defaultView;
  const style = document.createElement('link'); style.rel = 'stylesheet';
  style.href = new URL('../restoration-window.css', import.meta.url).href;
  document.head.append(style);
  const motion = view.matchMedia('(prefers-reduced-motion: reduce)');
  const allowed = () => document.documentElement.dataset.effects === 'on'
    && document.documentElement.dataset.stabilized !== 'true' && !motion.matches;
  let timer = null, animation = null, scattering = false, messageNode = null, pulseEnd = null;
  let nextPattern = 0, pattern = 0;
  const clearPulse = () => { clearTimeout(timer); timer = null; messageNode?.removeEventListener('animationend',pulseEnd); messageNode = pulseEnd = null; };
  const cancel = () => { clearPulse(); const active = animation; animation = null; active?.cancel(); };
  const dismiss = () => {
    clearPulse();
    const win = manager.windows.get(id);
    if (!win?.open) return;
    if (allowed() && !win.minimized) {
      animation = startSnakeDismissal(win.el, {
        zIndex:manager.zIndex + 1,
        pattern, durationScale:1 / 2.8, extraDurationMs:200,
        onComplete:()=>{animation = null;},
      });
    }
    scattering = true; manager.close(id); scattering = false;
  };
  desktop.addEventListener('click', event => {
    if (!event.target.closest('[data-layer-pending]')) return;
    pattern = nextPattern; nextPattern = (nextPattern + 1) % 3;
    cancel(); manager.open(id);
    const message = manager.windows.get(id).el.querySelector('.restoration-message');
    message.style.animation = 'none'; void message.offsetWidth; message.style.animation = '';
    // Five unchanged 360ms pulses; snake paths now last exactly 200ms longer.
    messageNode = message;
    pulseEnd = event => { if (event.animationName === 'restoration-glow') dismiss(); };
    message.addEventListener('animationend',pulseEnd);
    timer = setTimeout(dismiss,allowed() ? 2100 : 1800);
  });
  desktop.addEventListener('windowclosed',event=>{if(event.detail.id===id && !scattering)cancel();});
  const stopMotion = () => { if (!allowed()) { animation?.cancel(); animation = null; } };
  const observer = new view.MutationObserver(stopMotion);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-effects','data-stabilized']});
  motion.addEventListener?.('change',stopMotion);
  view.addEventListener('resize',()=>animation?.resize());
  view.addEventListener('pagehide',cancel);
}
