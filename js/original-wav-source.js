// Transport only: the existing audio element, decoder, controls and analyser play
// the original WAV. Published complete WAVs use the browser's native HTTP ranges.
// The earlier piece/file transports remain available for the protected baseline.
export function createOriginalWavSource(view = globalThis) {
  let transport = null, config = null, active = null, requested = null, warming = null;
  const files = new Map(), loads = new Map();
  let disk = null, serial = 0; const pendingFiles = new Map();
  const diskWorker = () => {
    if (disk) return disk;
    disk = new view.Worker(new URL('./original-wav-file-worker.js', import.meta.url));
    disk.onmessage = event => {
      const pending = pendingFiles.get(event.data.id); if (!pending) return;
      pendingFiles.delete(event.data.id); pending.cleanup();
      if (event.data.error) pending.reject(new Error(event.data.error));
      else pending.resolve(event.data.file);
    };
    disk.onerror = () => {
      for (const pending of pendingFiles.values()) { pending.cleanup(); pending.reject(new Error('Original audio cache unavailable')); }
      pendingFiles.clear(); disk.terminate(); disk = null;
    };
    return disk;
  };
  const cachedFile = (name, track, base, signal) => new Promise((resolve, reject) => {
    const worker = diskWorker(), id = ++serial;
    const cancel = () => worker.postMessage({ type: 'cancel', id });
    pendingFiles.set(id, { resolve, reject, cleanup: () => signal.removeEventListener('abort', cancel) });
    worker.postMessage({ type: 'load', id, name, track, base });
    signal.addEventListener('abort', cancel, { once: true }); if (signal.aborted) cancel();
  });
  const canLoad = () => view.isSecureContext && !!view.fetch && !!view.URL?.createObjectURL;
  const chromium = () => view.navigator?.userAgentData?.brands?.some(b => /Chromium|Google Chrome|Microsoft Edge/.test(b.brand));
  const key = track => track.originalSrc?.split('/').pop().replace(/\.wav$/, '');
  const manifest = () => config ??= view.fetch(new URL('../original-wavs.json', import.meta.url)).then(r => {
    if (!r.ok) throw new Error('Original audio metadata unavailable'); return r.json();
  }).catch(error => { config = null; throw error; });

  const prune = () => {
    const keep = new Set(['TEAR_OUT_THE_LIGHT', active, requested, warming]);
    for (const [name, record] of loads) if (!keep.has(name)) { record.abort.abort(); loads.delete(name); }
    for (const [name, url] of files) if (!keep.has(name)) { view.URL.revokeObjectURL(url); files.delete(name); }
    disk?.postMessage({ type: 'prune', keep: [...keep].filter(Boolean) });
  };
  const file = track => {
    const name = key(track);
    if (files.has(name)) return files.get(name);
    if (loads.has(name)) return loads.get(name).promise;
    const abort = new view.AbortController(), record = { abort, promise: null };
    record.promise = (async () => {
      const data = await manifest(), original = data.tracks[name];
      if (!original) throw new Error('Original audio not found');
      if (!view.navigator?.storage?.getDirectory || !view.Worker) throw new Error('Original audio disk cache unavailable');
      const file = await cachedFile(name, original, new URL(data.assetBase, view.location.href).href, abort.signal);
      if (abort.signal.aborted) throw new Error('Original audio request cancelled');
      if (file.size !== original.bytes) throw new Error('Original WAV size mismatch');
      const blob = new view.Blob([file], { type: 'audio/wav' });
      const url = view.URL.createObjectURL(blob); files.set(name, url); prune(); return url;
    })().catch(error => { abort.abort(); throw error; }).finally(() => { if (loads.get(name) === record) loads.delete(name); });
    loads.set(name, record); return record.promise;
  };

  let streamReady = false;
  const streaming = () => {
    if (transport) return transport;
    transport = new Promise(resolve => {
      const workers = view.navigator.serviceWorker, script = new URL('../original-wav-sw.js', import.meta.url);
      let settled = false;
      const finish = ready => {
        if (settled) return; settled = true; streamReady = ready;
        clearTimeout(timer); workers.removeEventListener('controllerchange', changed); resolve(ready);
      };
      const changed = () => { if (workers.controller?.scriptURL === script.href) finish(true); };
      const timer = setTimeout(() => finish(false), 10000);
      workers.addEventListener('controllerchange', changed);
      try { Promise.resolve(workers.register(script.href, { scope: new URL('./', script).pathname })).then(() => workers.ready).then(changed, () => finish(false)); }
      catch { finish(false); }
    });
    return transport;
  };
  const source = track => {
    if (track.originalStreamSrc && view.isSecureContext) {
      requested = key(track);
      if (warming !== requested) warming = null;
      prune();
      // A prepared next song is already complete; arbitrary jumps use native
      // HTTP ranges immediately instead of waiting for a whole-file download.
      const prepared = files.get(requested);
      if (prepared) return prepared;
      const pending = loads.get(requested);
      if (pending) { pending.abort.abort(); loads.delete(requested); }
      return track.originalStreamSrc;
    }
    if (!track.originalSrc || !canLoad()) return track.src;
    requested = key(track);
    if (warming !== requested) warming = null;
    prune();
    if (chromium() && view.navigator?.serviceWorker) {
      if (streamReady) return track.originalSrc;
      return streaming().then(ready => ready ? track.originalSrc : file(track)).catch(error => { view.console?.warn('Original WAV unavailable:', error.message); return track.src; });
    }
    try { const value = file(track); return typeof value === 'string' ? value : value.catch(error => { view.console?.warn('Original WAV unavailable:', error.message); return track.src; }); }
    catch { return track.src; }
  };
  source.activate = track => { active = key(track); requested = null; prune(); };
  source.warm = track => {
    if (!track?.originalSrc || !canLoad() || (streamReady && !track.originalStreamSrc)) return;
    warming = key(track); prune();
    return Promise.resolve(file(track)).catch(() => {});
  };
  // Keep the single next-song preparation through Pause/Stop for quick resume.
  // Selecting a different song still aborts stale requests and revokes unused URLs.
  source.cancelWarm = () => { prune(); };
  return source;
}
export const originalWavSource = createOriginalWavSource();
