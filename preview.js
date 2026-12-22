const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const url = params.get('u');
const name = params.get('d') || 'Responsive';
const uaKey = params.get('ua') || 'desktop';
let W = +params.get('w'), H = +params.get('h');
let scale = 1;
let me;

function note(text, ms = 2500) {
  $('note').textContent = text;
  $('note').style.display = 'block';
  clearTimeout(note.t);
  note.t = setTimeout(() => ($('note').style.display = 'none'), ms);
}

function layout() {
  const availW = innerWidth - 32, availH = innerHeight - 60 - 16;
  const fits = W <= availW && H <= availH;
  scale = $('fit').checked && !fits ? Math.min(availW / W, availH / H) : 1;
  $('ifr').style.width = W + 'px';
  $('ifr').style.height = H + 'px';
  $('ifr').style.transform = `scale(${scale})`;
  $('frame').style.width = Math.round(W * scale) + 'px';
  $('frame').style.height = Math.round(H * scale) + 'px';
  $('size').textContent = `${W} × ${H}` + (scale < 1 ? `  (shown at ${Math.round(scale * 100)}%)` : '');
  document.title = `${name} · ${W}×${H}`;
}

// Let the page load inside a frame: drop frame-blocking headers and send the device's UA,
// only for requests made from this tab.
async function setRules() {
  me = await chrome.tabs.getCurrent();
  const requestHeaders = [];
  const ua = UAS[uaKey];
  if (ua) {
    requestHeaders.push({ header: 'user-agent', operation: 'set', value: ua });
    requestHeaders.push({ header: 'sec-ch-ua-mobile', operation: 'set', value: MOBILE_UAS.has(uaKey) ? '?1' : '?0' });
  }
  const action = {
    type: 'modifyHeaders',
    responseHeaders: [
      { header: 'x-frame-options', operation: 'remove' },
      { header: 'content-security-policy', operation: 'remove' },
    ],
  };
  if (requestHeaders.length) action.requestHeaders = requestHeaders;
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [me.id],
    addRules: [{
      id: me.id,
      priority: 1,
      action,
      condition: {
        tabIds: [me.id],
        resourceTypes: ['sub_frame', 'script', 'stylesheet', 'image', 'font', 'xmlhttprequest', 'media', 'other'],
      },
    }],
  });
}

async function screenshot() {
  const r = $('frame').getBoundingClientRect();
  if (r.bottom > innerHeight || r.right > innerWidth) {
    return note('The device doesn’t fit on screen. Tick “Fit to window” or scroll so it’s fully visible.', 4000);
  }
  const dataUrl = await chrome.tabs.captureVisibleTab(me.windowId, { format: 'png' });
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const k = img.width / innerWidth; // screen pixels per CSS px
  const c = document.createElement('canvas');
  c.width = Math.round(r.width * k);
  c.height = Math.round(r.height * k);
  c.getContext('2d').drawImage(img, r.left * k, r.top * k, c.width, c.height, 0, 0, c.width, c.height);
  const saved = await saveImages(await createImageBitmap(c), W, {
    url, title: params.get('t') || new URL(url).hostname, size: `${W}x${H}`, device: name,
  }, await getOut());
  note(`Saved ${saved.kinds.join(' + ')} → ${saved.label}` + (saved.locked ? ' · folder access needs renewing in Settings' : ''), 4000);
}

(async () => {
  const sel = $('device');
  if (!findDevice(name)) sel.appendChild(new Option(`${name}  ${W}×${H}`, name));
  for (const g of DEVICE_GROUPS) {
    const og = document.createElement('optgroup');
    og.label = g.label;
    for (const [n, w, h] of g.items) og.appendChild(new Option(`${n}  ${w}×${h}`, n));
    sel.appendChild(og);
  }
  sel.value = name;
  sel.onchange = () => {
    const d = findDevice(sel.value);
    if (!d) return;
    const p = new URLSearchParams({ u: url, t: params.get('t') || '', w: d.w, h: d.h, d: d.name, ua: d.ua || 'desktop' });
    location.search = '?' + p;
  };
  $('url').textContent = url;
  $('url').title = url;
  try { $('fit').checked = JSON.parse(localStorage.getItem('fit') ?? 'true'); } catch { $('fit').checked = true; }
  layout();
  addEventListener('resize', layout);
  $('fit').onchange = () => { try { localStorage.setItem('fit', $('fit').checked); } catch {} layout(); };
  $('rotate').onclick = () => {
    [W, H] = [H, W];
    params.set('w', W); params.set('h', H);
    history.replaceState(null, '', '?' + params);
    layout();
  };
  $('reload').onclick = () => { $('ifr').src = url; };
  $('shot').onclick = screenshot;
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'previewShot' && me && msg.tabId === me.id) screenshot();
  });

  await setRules();
  $('ifr').src = url;
})();
