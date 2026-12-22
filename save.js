// Encoding + saving, shared by the offscreen document, preview tab and settings page
// (all extension pages, so they share one IndexedDB and one chosen folder).
//
// Raw = lossless PNG at screen pixels (2x on Retina). Web = WebP/JPEG, by default at 1x CSS size.
// Files go to the folder picked in Settings, or Downloads/Viewport Ruler/ if none (or access lapsed).
const OUT_DEFAULTS = { raw: true, webp: true, jpg: true, scale: 1, q: 82 };

async function getOut() {
  const { out } = await chrome.storage.sync.get({ out: {} });
  return { ...OUT_DEFAULTS, ...out };
}

// ---- tiny IndexedDB key/value (folder handles can't go in chrome.storage) ----
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('viewport-ruler', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('IndexedDB blocked'));
    setTimeout(() => rej(new Error('IndexedDB timeout')), 2000);
  });
}
async function kv(key, value) {
  let db;
  try { db = await idb(); } catch { return undefined; } // storage unavailable: behave as "no folder"

  return new Promise((res) => {
    const st = db.transaction('kv', value === undefined ? 'readonly' : 'readwrite').objectStore('kv');
    const q = value === undefined ? st.get(key) : value === null ? st.delete(key) : st.put(value, key);
    q.onsuccess = () => res(q.result);
    q.onerror = () => res(undefined);
  });
}

async function folderStatus() {
  const handle = await kv('folder');
  if (!handle) return { mode: 'downloads' };
  let perm = 'prompt';
  try { perm = await handle.queryPermission({ mode: 'readwrite' }); } catch {}
  return { mode: 'folder', name: handle.name, granted: perm === 'granted', handle };
}

async function writeFile(root, path, blob) {
  const parts = path.split('/');
  const file = parts.pop();
  let dir = root;
  for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
  const dot = file.lastIndexOf('.');
  let name = file;
  for (let n = 2; ; n++) { // never overwrite: "name (2).png"
    try { await dir.getFileHandle(name); name = `${file.slice(0, dot)} (${n})${file.slice(dot)}`; } catch { break; }
  }
  const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await w.write(blob);
  await w.close();
}

const pageDir = (path) => path.replace(/\/(Raw|Web)\/[^/]*$/, '/').replace(/\/[^/]*\.\w+$/, '/');

// files: [{ path: 'Viewport Ruler/site/page/Raw/x.png', blob }]
// Returns { label, locked, downloads? } — downloads is set when the caller must start them
// (the offscreen document has no chrome.downloads).
async function persist(files) {
  const st = await folderStatus();
  if (st.mode === 'folder' && st.granted) {
    try {
      for (const f of files) await writeFile(st.handle, f.path.replace(/^Viewport Ruler\//, ''), f.blob);
      return { label: `${st.name}/${pageDir(files[0].path).replace(/^Viewport Ruler\//, '')}` };
    } catch (e) { console.warn('Folder write failed, using Downloads', e); }
  }
  const label = `Downloads/${pageDir(files[0].path)}`;
  const locked = st.mode === 'folder';
  const list = files.map((f) => ({ url: URL.createObjectURL(f.blob), filename: f.path }));
  setTimeout(() => list.forEach((d) => URL.revokeObjectURL(d.url)), 5 * 60e3);
  if (chrome.downloads) {
    for (const d of list) await chrome.downloads.download({ ...d, conflictAction: 'uniquify', saveAs: false });
    return { label, locked };
  }
  return { label, locked, downloads: list };
}

// bitmap: capture at screen pixels. oneXWidth: its width in CSS px. meta: { url, title, size, device }.
async function saveImages(bitmap, oneXWidth, meta, o) {
  const when = new Date(); // same timestamp for every format of this capture
  const path = (ext, sub) => shotPath(meta.url, meta.title, meta.size, meta.device, ext, sub, when);
  const files = [], kinds = [];

  if (o.raw || (!o.webp && !o.jpg)) {
    const c = new OffscreenCanvas(bitmap.width, bitmap.height);
    c.getContext('2d').drawImage(bitmap, 0, 0);
    files.push({ path: path('png', 'Raw'), blob: await c.convertToBlob({ type: 'image/png' }) });
    kinds.push('PNG');
  }
  if (o.webp || o.jpg) {
    const k = o.scale === 1 ? Math.min(1, oneXWidth / bitmap.width) : 1;
    const w = Math.round(bitmap.width * k), h = Math.round(bitmap.height * k);
    const c = new OffscreenCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    if (o.webp) { files.push({ path: path('webp', 'Web'), blob: await c.convertToBlob({ type: 'image/webp', quality: o.q / 100 }) }); kinds.push('WebP'); }
    if (o.jpg) { files.push({ path: path('jpg', 'Web'), blob: await c.convertToBlob({ type: 'image/jpeg', quality: o.q / 100 }) }); kinds.push('JPEG'); }
  }
  return { kinds, ...(await persist(files)) };
}
