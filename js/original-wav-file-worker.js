// A disk-backed, origin-private cache for unchanged original WAVs. No audio is
// played or decoded in this worker. Streaming writes keep large masters off the JS heap.
const jobs = new Map();
let queue = Promise.resolve();
const directory = () => navigator.storage.getDirectory().then(root => root.getDirectoryHandle('lattice-original-wavs-v1', { create: true }));
async function originalFile(name, track, base, signal) {
  const dir = await directory(), filename = `${name}-${track.sha256}.wav`, marker = filename + '.ready';
  try {
    await dir.getFileHandle(marker);
    const file = await (await dir.getFileHandle(filename)).getFile();
    if (file.size === track.bytes) return file;
  } catch {}
  try { await dir.removeEntry(marker); } catch {}
  const handle = await dir.getFileHandle(filename, { create: true });
  const writer = await handle.createSyncAccessHandle();
  let offset = 0;
  try {
    writer.truncate(0);
    for (const part of track.chunks) {
      if (signal.aborted) throw new Error('Original audio request cancelled');
      const response = await fetch(new URL(part.file, base), { signal, priority: 'low', headers: { Range: `bytes=0-${part.size - 1}` } });
      if (!response.ok || !response.body) throw new Error('Original audio file unavailable');
      const reader = response.body.getReader(); let count = 0;
      try {
        while (true) {
          const data = await reader.read(); if (data.done) break;
          count += data.value.byteLength;
          if (count > part.size) throw new Error('Original audio piece exceeded size');
          let at = 0;
          while (at < data.value.byteLength) {
            const written = writer.write(data.value.subarray(at), { at: offset });
            if (!written) throw new Error('Original audio cache write failed');
            offset += written; at += written;
          }
        }
      } finally { reader.releaseLock(); }
      if (count !== part.size) throw new Error('Original audio file incomplete');
    }
    if (offset !== track.bytes || signal.aborted) throw new Error('Original audio file incomplete');
    writer.flush();
  } finally { writer.close(); }
  await dir.getFileHandle(marker, { create: true });
  return handle.getFile();
}
self.addEventListener('message', event => {
  const data = event.data;
  if (data.type === 'cancel') { jobs.get(data.id)?.abort(); return; }
  if (data.type === 'prune') {
    queue = queue.catch(() => {}).then(async () => {
      const dir = await directory();
      for await (const name of dir.keys()) if (!data.keep.some(key => name.startsWith(key + '-'))) await dir.removeEntry(name).catch(() => {});
    });
    return;
  }
  if (data.type !== 'load') return;
  const controller = new AbortController(); jobs.set(data.id, controller);
  queue = queue.catch(() => {}).then(async () => {
    try {
      if (!/^[A-Z_]+$/.test(data.name) || !/^[a-f0-9]{64}$/.test(data.track.sha256)) throw new Error('Invalid original audio metadata');
      if (controller.signal.aborted) throw new Error('Original audio request cancelled');
      const file = await originalFile(data.name, data.track, data.base, controller.signal);
      self.postMessage({ id: data.id, file });
    } catch (error) { self.postMessage({ id: data.id, error: error.message }); }
    finally { jobs.delete(data.id); }
  });
});
