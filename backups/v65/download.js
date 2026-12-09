export async function assembleCurrentBackup({ recipeURL = new URL('./recipe.json', import.meta.url), fetchFile = fetch, progress = () => {} } = {}) {
  const load = async url => {
    const response = await fetchFile(url, { credentials: 'include', cache: 'no-store' });
    if (!response.ok) throw new Error(`Download returned ${response.status}. Please refresh and try again.`);
    return response;
  };
  const check = async (data, bytes, expected) => {
    if (data.byteLength !== bytes) throw new Error('A backup file was incomplete. Please try again.');
    const digest = await crypto.subtle.digest('SHA-256', data);
    const actual = [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('');
    if (actual !== expected) throw new Error('A backup file failed verification. Please try again.');
  };
  const recipe = await (await load(recipeURL)).json();
  const support = await (await load(new URL(recipe.support, recipeURL))).arrayBuffer();
  await check(support, recipe.supportBytes, recipe.supportSha256);
  const parts = []; let completed = 0;
  for (const segment of recipe.segments) {
    let bytes;
    if (segment.type === 'support') {
      if (segment.offset < 0 || segment.offset + segment.bytes > support.byteLength) throw new Error('Invalid backup data. Please refresh.');
      bytes = new Uint8Array(support, segment.offset, segment.bytes);
    } else if (segment.type === 'asset') {
      bytes = await (await load(new URL(segment.url, recipeURL))).arrayBuffer();
      await check(bytes, segment.bytes, segment.sha256);
    } else throw new Error('Invalid backup data. Please refresh.');
    parts.push(bytes); completed += bytes.byteLength; progress(completed, recipe.bytes);
  }
  if (completed !== recipe.bytes) throw new Error('The backup was incomplete. Please try again.');
  return { blob: new Blob(parts, { type: 'application/zip' }), filename: recipe.filename, sha256: recipe.sha256 };
}

if (typeof document !== 'undefined') {
  const button = document.querySelector('[data-current-backup]');
  if (button) {
    const status = document.querySelector('#current-backup-status');
    const save = document.querySelector('#current-backup-save');
    let previousURL;
    button.addEventListener('click', async () => {
      button.disabled = true; save.hidden = true;
      status.textContent = 'Preparing and verifying your current v65 ZIP…';
      try {
        const backup = await assembleCurrentBackup({ progress: (bytes, total) => {
          status.textContent = `Preparing ZIP: ${(bytes / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MiB…`;
        } });
        if (previousURL) URL.revokeObjectURL(previousURL);
        previousURL = URL.createObjectURL(backup.blob);
        save.href = previousURL; save.download = backup.filename; save.hidden = false;
        status.textContent = 'Current v65 ZIP verified and ready. If saving did not start, click SAVE CURRENT v65 ZIP below.';
        save.click();
      } catch (error) { status.textContent = error.message; }
      finally { button.disabled = false; }
    });
  }
}
