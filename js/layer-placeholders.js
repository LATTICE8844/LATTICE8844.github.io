// Only missing layers; Canaan/Noah and existing 001/004/006 remain untouched.
export function installLayerPlaceholders(desktop, manager) {
  const id = 'layer-restoration';
  const missing = [[0,'N'],[2,'II'],[3,'III'],[5,'V'],[7,'VII'],[8,'VIII'],[9,'IX']];
  const glyphs = {I:['11111','00100','00100','00100','00100','00100','11111'],V:['10001','10001','10001','10001','01010','01010','00100'],X:['10001','01010','01010','00100','01010','01010','10001'],N:['10001','11001','11001','10101','10011','10011','10001']};
  const icon = roman => {
    const start = (64 - roman.length * 12 + 2) / 2;
    let cells = '';
    [...roman].forEach((letter,i) => glyphs[letter].forEach((row,y) => [...row].forEach((bit,x) => { if(bit==='1') cells += `<rect x="${start+i*12+x*2}" y="${12+y*2}" width="2" height="2"/>`; })));
    return `<svg viewBox="0 0 64 40" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor">${cells}</svg>`;
  };
  const content = manager.apps.files.content;
  manager.apps.files.content = () => content() + missing.map(([number,roman]) => `<button type="button" class="desktop-icon files-disk" data-layer-pending="${number}" aria-label="Layer ${String(number).padStart(3,'0')} restoration underway">${icon(roman)}<span>LAYER // ${String(number).padStart(3,'0')}</span></button>`).join('');
  manager.apps[id] = {title:'THE SYSTEM BUG',task:'THE SYSTEM BUG',content:()=>'<p role="status">Restoration Underway</p>'};
  let timer = null;
  const cancel = () => { clearTimeout(timer); timer = null; };
  desktop.addEventListener('click', event => {
    if (!event.target.closest('[data-layer-pending]')) return;
    cancel(); manager.open(id);
    timer = setTimeout(() => { timer = null; manager.close(id); },3500);
  });
  desktop.addEventListener('windowclosed',event=>{if(event.detail.id===id)cancel();});
}
