/* Only /original-wav/ is intercepted. Existing pages, presentations, media,
 * controls and network requests keep their established behavior. No offline cache.
 */
importScripts('./original-wav-runtime.js');
const prefix = new URL('./original-wav/', self.location.href).pathname;
let manifest;
const data = () => manifest ??= fetch(new URL('./original-wavs.json', self.location.href), { cache: 'no-cache' }).then(response => {
  if (!response.ok) throw new Error('Original WAV manifest unavailable');
  return response.json();
}).catch(error => { manifest = null; throw error; });
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(prefix)) return;
  const filename = url.pathname.slice(prefix.length);
  if (!/^[A-Z_]+\.wav$/.test(filename) || !['GET', 'HEAD'].includes(event.request.method)) return;
  event.respondWith(data().then(config => {
    const track = config.tracks[filename.slice(0, -4)];
    if (!track) return new Response('Original WAV not found', { status: 404 });
    return LatticeOriginalWav.audioResponse(event.request, track, new URL(config.assetBase, self.location.href));
  }).catch(() => new Response('Original WAV temporarily unavailable', { status: 502 })));
});
