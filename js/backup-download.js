export const BACKUP_NAME = 'LatticeOS-code-and-notes-2026-11-17.zip';
export const BACKUP_SHA256 = 'd19aca40282c37009e184dfeef3afc5783ab9ba9e5b9f4ef35fd1575a7a85c0d';

// Owner-requested front-end prompt only; direct ZIP URLs remain accessible.
export function installBackupAuthentication(document) {
  const dialog = document.querySelector('[data-backup-auth]');
  const content = document.querySelector('[data-backup-content]');
  if (!dialog || !content) return;
  const form = dialog.querySelector('form');
  const input = form.querySelector('input');
  const status = dialog.querySelector('[role="status"]');
  content.hidden = true;
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (input.value !== 'hellodarkness') {
      status.textContent = 'ACCESS DENIED // INVALID PASSWORD';
      input.setAttribute('aria-invalid', 'true');
      input.focus(); input.select();
      return;
    }
    input.value = ''; input.removeAttribute('aria-invalid');
    content.hidden = false;
    dialog.close();
    content.querySelector('[data-current-backup], [data-backup-download]')?.focus();
  });
  dialog.addEventListener('cancel', event => event.preventDefault());
  dialog.showModal();
  input.focus();
}

export async function verifyBackupBytes(bytes) {
  const signature = new Uint8Array(bytes);
  if (signature[0] !== 80 || signature[1] !== 75) throw new Error('The server returned a sign-in page or another response instead of the ZIP.');
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
  if (hex !== BACKUP_SHA256) throw new Error('The download was incomplete or changed. Please try again.');
}

export async function fetchBackup(url, progress = () => {}) {
  const response = await fetch(url, { credentials: 'include', cache: 'no-store' });
  if (!response.ok) throw new Error(`Download returned ${response.status}. Sign in to this Site, refresh it, and try again.`);
  let bytes;
  if (response.body?.getReader) {
    const reader = response.body.getReader(), chunks = [];
    let length = 0;
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      chunks.push(item.value); length += item.value.length; progress(length);
    }
    const combined = new Uint8Array(length); let offset = 0;
    for (const chunk of chunks) { combined.set(chunk, offset); offset += chunk.length; }
    bytes = combined.buffer;
  } else bytes = await response.arrayBuffer();
  await verifyBackupBytes(bytes);
  return new Blob([bytes], { type: 'application/zip' });
}

if (typeof document !== 'undefined') {
  installBackupAuthentication(document);
  document.querySelectorAll('[data-backup-download]').forEach(button => {
    let previousUrl;
    button.addEventListener('click', async () => {
      const status = document.getElementById(button.dataset.backupStatus);
      const save = document.getElementById(button.dataset.backupSave);
      button.disabled = true; status.textContent = 'Fetching your complete ZIP…';
      try {
        const blob = await fetchBackup(new URL(button.dataset.backupUrl, document.baseURI), count => {
          status.textContent = `Fetching ZIP: ${(count / 1048576).toFixed(1)} / 18.4 MiB…`;
        });
        if (previousUrl) URL.revokeObjectURL(previousUrl);
        previousUrl = URL.createObjectURL(blob);
        save.href = previousUrl; save.download = BACKUP_NAME; save.hidden = false;
        status.textContent = 'ZIP verified and ready. If saving did not start, click SAVE ZIP FILE below.';
        save.click();
      } catch (error) {
        status.textContent = error.message;
      } finally { button.disabled = false; }
    });
  });
}
