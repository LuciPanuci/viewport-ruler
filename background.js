importScripts('devices.js', 'save.js');
const PREVIEW_URL = chrome.runtime.getURL('preview.html');

// Screenshot of the visible page area (no tabs/address bar/sidebar) into Downloads/Viewport Ruler/<tab>/.
// Encoding + writing happens in the offscreen document (it can use the chosen folder).
async function shot(tab, size, cssWidth) {
  const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
  await ensureOffscreen();
  const r = await chrome.runtime.sendMessage({
    target: 'offscreen', type: 'saveShot', dataUrl, oneXWidth: cssWidth,
    meta: { url: tab.url, title: tab.title, size }, out: await getOut(),
  });
  await startDownloads(r?.downloads);
  return r || { ok: false, error: 'Saving failed.' };
}

async function startDownloads(list) {
  for (const d of list || []) await chrome.downloads.download({ ...d, conflictAction: 'uniquify', saveAs: false });
}

chrome.commands.onCommand.addListener(async (cmd, tab) => {
  tab ||= (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  if (!tab) return;
  if (cmd !== 'take-screenshot') return;
  if (tab.url?.startsWith(PREVIEW_URL)) return chrome.runtime.sendMessage({ type: 'previewShot', tabId: tab.id }).catch(() => {});
  // Let the page hide the panel first; fall back to a direct capture if no content script.
  chrome.tabs.sendMessage(tab.id, { type: 'doShot' }).catch(() => shot(tab, ''));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Toolbar icon / Alt+Shift+R: toggle the floating panel on every tab.
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.url?.startsWith(PREVIEW_URL)) return; // preview tab has its own toolbar
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'ping' });
  } catch {
    // Tab was open before the extension was installed/reloaded: inject now.
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['config.js', 'devices.js', 'content.js'] });
    } catch {
      return flash(tab.id, 'n/a');
    }
  }
  const { panelOpen } = await chrome.storage.sync.get({ panelOpen: false });
  await chrome.storage.sync.set({ panelOpen: !panelOpen });
});

async function measure(tabId, windowId) {
  const win = await chrome.windows.get(windowId);
  let zoom = 1;
  try { zoom = await chrome.tabs.getZoom(tabId); } catch {}
  let content = null;
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId }, func: () => [innerWidth, innerHeight] });
    content = { w: Math.round(r.result[0] * zoom), h: Math.round(r.result[1] * zoom) };
  } catch {}
  return { win: { w: win.width, h: win.height, left: win.left, top: win.top, state: win.state }, zoom, content };
}

async function openPreview(tab, name, W, H, ua) {
  const p = new URLSearchParams({ u: tab.url, t: tab.title || '', w: W, h: H, d: name || 'Responsive', ua: ua || 'desktop' });
  await chrome.tabs.create({ url: `${PREVIEW_URL}?${p}`, index: tab.index + 1, windowId: tab.windowId });
}

async function resize(tab, W, H, mode, name) {
  const win = await chrome.windows.get(tab.windowId);
  if (win.state !== 'normal') {
    await chrome.windows.update(win.id, { state: 'normal' });
    await sleep(win.state === 'fullscreen' ? 900 : 300);
  }
  let m = await measure(tab.id, win.id);
  const before = { left: m.win.left, top: m.win.top, width: m.win.w, height: m.win.h };
  const pick = () => (mode === 'content' ? m.content : m.win);
  if (!pick()) return { ok: false, error: 'Can’t read the page size here.' };

  // Resize, re-measure, correct (the OS sometimes rounds or clamps).
  for (let i = 0; i < 4; i++) {
    const dx = W - pick().w, dy = H - pick().h;
    if (!dx && !dy) break;
    await chrome.windows.update(win.id, { width: m.win.w + dx, height: m.win.h + dy });
    await sleep(200);
    m = await measure(tab.id, win.id);
  }
  const got = pick();
  if (got.w === W && got.h === H) return { ok: true, got };
  // Screen (Dock, menu bar, browser bars) or the browser's minimum width got in the way.
  // Leave the window at the closest size and say so, rather than silently doing something else.
  return { ok: false, tooBig: got.w < W || got.h < H, got };
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.target === 'offscreen') return;
  const tab = sender.tab;
  (async () => {
    if (msg.type === 'openOptions') { await chrome.runtime.openOptionsPage(); return { ok: true }; }
    if (msg.type === 'info') return measure(tab.id, tab.windowId);
    if (msg.type === 'shot') return shot(tab, msg.size, msg.w);
    if (msg.type === 'resize') return resize(tab, msg.W, msg.H, msg.mode, msg.name);
    if (msg.type === 'preview') { await openPreview(tab, msg.name, msg.W, msg.H, msg.ua); return { ok: true }; }
  })().then(reply, (e) => reply({ ok: false, error: String(e) }));
  return true;
});

// Keep the panel's numbers right when zoom or window bounds change.
const poke = (tabId) => chrome.tabs.sendMessage(tabId, { type: 'refresh' }).catch(() => {});
chrome.tabs.onZoomChange.addListener(({ tabId }) => poke(tabId));
chrome.windows.onBoundsChanged?.addListener(async (w) => {
  const [t] = await chrome.tabs.query({ active: true, windowId: w.id });
  if (t) poke(t.id);
});

// Clean up the preview tab's header rule when it closes.
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [tabId] }).catch(() => {});
});

function flash(tabId, text) {
  chrome.action.setBadgeBackgroundColor({ color: '#6b7280' });
  chrome.action.setBadgeText({ tabId, text });
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }), 2000);
}

// Hidden document that encodes images and writes to the chosen folder.
async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument?.()) return;
  try {
    await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['BLOBS'], justification: 'Encode and save screenshots' });
  } catch (e) { if (!String(e).includes('single offscreen')) throw e; }
}
