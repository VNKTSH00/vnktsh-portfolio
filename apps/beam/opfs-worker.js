// Beam — writes an incoming file into this site's private browser storage
// (the Origin Private File System), straight to disk, a chunk at a time.
// Runs in a worker because the in-place, no-copy writer
// (createSyncAccessHandle) only exists in workers. Works in Chrome, Edge,
// Firefox and Safari (iOS too).
//
// One file at a time. Messages: {id, op:'open', dir: [folder, ...], name} -> {op:'write', data}
// ... -> {op:'close'} (or {op:'abort'}). Every message gets {id, ok, error?}.

let handle = null;
let pos = 0;

self.onmessage = async (event) => {
  const { id, op } = event.data;
  try {
    if (op === 'open') {
      let dir = await navigator.storage.getDirectory();
      for (const part of event.data.dir) dir = await dir.getDirectoryHandle(part, { create: true });
      const file = await dir.getFileHandle(event.data.name, { create: true });
      handle = await file.createSyncAccessHandle();
      await handle.truncate(0);
      pos = 0;
    } else if (op === 'write') {
      const bytes = new Uint8Array(event.data.data);
      const written = await handle.write(bytes, { at: pos });
      if (written !== bytes.byteLength) throw new Error('Disk full or write refused');
      pos += written;
    } else if (op === 'close' || op === 'abort') {
      if (handle) {
        if (op === 'close') await handle.flush();
        await handle.close();
      }
      handle = null;
    }
    self.postMessage({ id, ok: true });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
