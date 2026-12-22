// Hidden document that encodes screenshots (PNG / WebP / JPEG) and writes them to the
// chosen folder or Downloads (service workers can't use canvas blobs or folder handles).
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m.target !== 'offscreen' || m.type !== 'saveShot') return;
  (async () => {
    const bitmap = await createImageBitmap(await (await fetch(m.dataUrl)).blob());
    return { ok: true, ...(await saveImages(bitmap, m.oneXWidth || bitmap.width, m.meta, m.out)) };
  })().then(reply, (e) => reply({ ok: false, error: String(e?.message || e) }));
  return true;
});
