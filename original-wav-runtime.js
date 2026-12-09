/* Original WAV transport only. The browser remains the audio decoder/player.
 * Range parsing follows the project's existing static server and HTTP byte-range rules.
 * No samples are decoded, normalized, quantized or otherwise changed here.
 */
(() => {
  function parseRange(value, size) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(value || '');
    if (!match || (!match[1] && !match[2]) || size <= 0) return null;
    let start, end;
    if (!match[1]) {
      const length = Number(match[2]);
      if (!Number.isSafeInteger(length) || length <= 0) return null;
      start = Math.max(0, size - length); end = size - 1;
    } else {
      start = Number(match[1]);
      end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start) return null;
    return { start, end };
  }

  function validateTrack(track) {
    if (!Number.isSafeInteger(track?.bytes) || track.bytes <= 0 || !track.chunks?.length) throw new Error('Invalid original WAV manifest');
    let position = 0;
    for (const part of track.chunks) {
      if (part.start !== position || !Number.isSafeInteger(part.size) || part.size <= 0 || !/^tracks\/[A-Z_]+\/part-\d{3}\.bin$/.test(part.file)) throw new Error('Invalid original WAV pieces');
      position += part.size;
    }
    if (position !== track.bytes) throw new Error('Incomplete original WAV');
  }

  function rangePieces(track, range) {
    return track.chunks.filter(part => part.start <= range.end && part.start + part.size > range.start).map(part => ({
      part, start: Math.max(0, range.start - part.start), end: Math.min(part.size - 1, range.end - part.start),
    }));
  }

  async function audioResponse(request, track, base, fetchSource = fetch) {
    validateTrack(track);
    const value = request.headers.get('Range');
    const range = value ? parseRange(value, track.bytes) : { start: 0, end: track.bytes - 1 };
    const headers = new Headers({ 'Content-Type': 'audio/wav', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', 'X-Lattice-WAV-SHA256': track.sha256 });
    if (!range) {
      headers.set('Content-Range', `bytes */${track.bytes}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set('Content-Length', String(range.end - range.start + 1));
    if (value) headers.set('Content-Range', `bytes ${range.start}-${range.end}/${track.bytes}`);
    if (request.method === 'HEAD') return new Response(null, { status: value ? 206 : 200, headers });

    const pieces = rangePieces(track, range), abort = new AbortController();
    let index = 0, reader = null, remaining = 0, stopped = false;
    const stop = () => { stopped = true; abort.abort(); reader?.cancel().catch(() => {}); request.signal.removeEventListener('abort', stop); };
    request.signal.addEventListener('abort', stop, { once: true });
    if (request.signal.aborted) stop();
    const body = new ReadableStream({
      async pull(controller) {
        if (stopped) { controller.close(); return; }
        try {
          while (true) {
            if (!reader) {
              if (index === pieces.length) { request.signal.removeEventListener('abort', stop); controller.close(); return; }
              const piece = pieces[index++], expected = `bytes ${piece.start}-${piece.end}/${piece.part.size}`;
              const response = await fetchSource(new URL(piece.part.file, base), {
                headers: { Range: `bytes=${piece.start}-${piece.end}` }, signal: abort.signal, credentials: 'same-origin',
              });
              const full = piece.start === 0 && piece.end === piece.part.size - 1;
              if (!(response.status === 206 && response.headers.get('Content-Range') === expected) && !(full && response.status === 200)) throw new Error('Original WAV source range unavailable');
              if (!response.body) throw new Error('Original WAV source missing');
              reader = response.body.getReader(); remaining = piece.end - piece.start + 1;
            }
            const data = await reader.read();
            if (data.done) {
              if (remaining !== 0) throw new Error('Original WAV piece truncated');
              reader.releaseLock(); reader = null; continue;
            }
            if (data.value.byteLength > remaining) throw new Error('Original WAV piece exceeded range');
            remaining -= data.value.byteLength; controller.enqueue(data.value); return;
          }
        } catch (error) { stop(); controller.error(error); }
      },
      cancel() { stop(); },
    });
    return new Response(body, { status: value ? 206 : 200, headers });
  }
  globalThis.LatticeOriginalWav = Object.freeze({ parseRange, validateTrack, rangePieces, audioResponse });
})();
