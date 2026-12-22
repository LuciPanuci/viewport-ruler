// Floating, draggable size panel (toggle with the toolbar icon or Alt+Shift+R),
// plus a small size badge while resizing when the panel is closed.
(() => {
  if (window.top !== window || window.__viewportRuler) return;
  window.__viewportRuler = true;

  const S = { panelOpen: false, collapsed: false, mode: 'content', badge: true, 
    out: { raw: true, webp: true, jpg: true, scale: 1, q: 82 }, pos: null, folderName: '', lastW: 1440, lastH: 900, device: '' };
  let info = { zoom: 1, win: null };
  let root, host, el = {}, badgeTimer, refreshing = false;

  const send = (msg) => chrome.runtime.sendMessage(msg).catch(() => null);
  const save = (patch) => { Object.assign(S, patch); try { chrome.storage.sync.set(patch).catch(() => {}); } catch {} };

  function build() {
    host = document.createElement('div');
    host.style.cssText = 'all:initial;position:fixed;top:0;left:0;z-index:2147483647;';
    root = host.attachShadow({ mode: 'closed' });
    const groups = DEVICE_GROUPS.map((g) =>
      `<optgroup label="${g.label}">${g.items.map(([n, w, h]) => `<option value="${n}">${n}  ${w}×${h}</option>`).join('')}</optgroup>`).join('');
    root.innerHTML = `
<style>
  :host { ${BRAND_CSS} }
  @media (prefers-color-scheme: dark) { :host { ${BRAND_CSS_DARK} } }
  input[type=checkbox] { -webkit-appearance:none; appearance:none; width:14px; height:14px; margin:0; flex:none; border-radius:4px; background:var(--field2); cursor:pointer; }
  input[type=checkbox]:checked { background:var(--chk) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 6.3l2.3 2.3 4.7-5' fill='none' stroke='%23f29f05' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/10px no-repeat; }
  input[type=range] { accent-color:var(--accent); }
  * { box-sizing:border-box; font-family:-apple-system,system-ui,sans-serif; }
  .panel { position:fixed; width:290px; background:var(--bg); color:var(--fg); border-radius:12px; font-size:13px; line-height:1.4;
    box-shadow:0 12px 40px rgba(8,17,16,.32); overflow:hidden; display:none; }
  .head { display:flex; align-items:center; gap:6px; padding:8px 8px 8px 12px; cursor:grab; user-select:none; background:var(--field); }
  .head:active { cursor:grabbing; }
  .title { flex:1; font-weight:600; font-size:12px; color:var(--muted); white-space:nowrap; overflow:hidden; }
  .wm { font:700 13px ui-monospace,SFMono-Regular,Menlo,monospace; text-decoration:none; }
  .title b { color:var(--fg); font:600 13px ui-monospace,SFMono-Regular,Menlo,monospace; }
  .collapsed .appname { display:none; }
  .hb { border:0; background:none; color:var(--muted); width:24px; height:22px; border-radius:5px; cursor:pointer; font-size:15px; line-height:1; }
  .hb:hover { background:var(--bg); color:var(--fg); }
  .hb svg { display:block; margin:auto; }
  .body { padding:12px; }
  .seg { display:flex; background:var(--field); border-radius:8px; padding:3px; }
  .seg button { flex:1; border:0; background:none; color:var(--muted); padding:5px; border-radius:6px; font-size:12.5px; cursor:pointer; }
  .seg button.on { background:var(--bg); color:var(--on); font-weight:600; }
  .big { font:600 30px/1.1 ui-monospace,SFMono-Regular,Menlo,monospace; margin:12px 0 3px; letter-spacing:-.5px; }
  .meta { color:var(--muted); font-size:11.5px; min-height:17px; }
  .lbl { font-size:10.5px; text-transform:uppercase; letter-spacing:.06em; color:var(--muted); margin:14px 0 6px; font-weight:600; }
  select, input { border:0; border-radius:6px; background:var(--field); color:var(--fg); font-size:13px; }
  select { width:100%; padding:6px; }
  .row { display:flex; gap:6px; align-items:center; margin-top:6px; }
  input[type=number] { width:70px; padding:6px 7px; font-family:ui-monospace,Menlo,monospace; }
  .btn { border:0; border-radius:6px; background:var(--field); color:var(--fg); padding:6px 9px; cursor:pointer; font-size:14px; }
  .apply { margin-left:auto; background:var(--apply); color:var(--apply-fg); font-weight:600; font-size:13px; padding:6px 13px; }
  .shot { width:100%; margin-top:10px; font-size:13px; font-weight:600; padding:8px; }
  .key { color:var(--muted); font-weight:400; margin-left:4px; }
  .status { word-break:break-word; font-size:11.5px; min-height:16px; margin-top:8px; color:var(--muted); }
  .status.err { color:var(--err); } .status.ok { color:var(--ok); }
  details.opts { margin-top:12px; background:var(--field); border-radius:8px; padding:7px 10px; }
  details.opts summary { cursor:pointer; font-size:12px; color:var(--muted); list-style:none; }
  details.opts summary::-webkit-details-marker { display:none; }
  details.opts summary b { color:var(--fg); font-weight:600; }
  details.opts[open] summary { margin-bottom:6px; }
  details.opts .row { flex-wrap:wrap; gap:4px 12px; font-size:12px; color:var(--muted); }
  details.opts select { width:auto; padding:3px 6px; background:var(--bg); font-size:12px; }
  details.opts input[type=range] { flex:1; accent-color:var(--accent); }
  .qv { font-family:ui-monospace,Menlo,monospace; color:var(--fg); width:22px; }
  .chk { display:flex; align-items:center; gap:6px; font-size:12px; color:var(--muted); margin-top:4px; cursor:pointer; }
  .saveto { display:flex; align-items:center; gap:6px; font-size:12px; color:var(--muted); margin-top:8px; }
  .saveto b { color:var(--fg); flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .saveto button { border:0; border-radius:5px; background:var(--bg); color:var(--on); font-size:12px; font-weight:600; padding:3px 8px; cursor:pointer; }
  .about { display:none; padding:12px; background:var(--field); flex-direction:column; align-items:center; gap:10px; }
  .about.open { display:flex; }
  .keys { display:grid; grid-template-columns:auto 1fr; gap:5px 10px; font-size:12px; color:var(--muted); width:100%; }
  kbd { font:600 11.5px ui-monospace,Menlo,monospace; color:var(--fg); background:var(--bg); padding:1px 6px; border-radius:4px; }
  .arow { display:flex; gap:6px; width:100%; }
  .arow > * { flex:1; text-align:center; font-size:12.5px; font-weight:600; padding:6px 10px; border-radius:6px; }
  .arow .settings { background:var(--bg); color:var(--fg); }
  .arow .donate { text-decoration:none; color:#18181b; background:var(--orange); }
  .hb.on { background:var(--bg); color:var(--fg); }
  .credit { display:flex; align-items:center; gap:4px; font-size:10.5px; color:var(--muted); text-decoration:none; }
  .credit img { width:12px; height:12px; }
  .credit .wm { font-size:11px; }
  .collapsed .body { display:none; }
  .badge { position:fixed; right:12px; bottom:12px; display:none; pointer-events:none; color:#fff; background:rgba(18,20,24,.88);
    padding:8px 12px; border-radius:8px; font:600 15px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace; box-shadow:0 4px 16px rgba(0,0,0,.35); }
</style>
<div class="panel" part="panel">
  <div class="head" title="Drag to move · Alt+Shift+R to show/hide">
    <span class="title"><span class="appname">Viewport Ruler</span> <b class="mini"></b></span>
    <button class="hb" data-act="shot" title="Screenshot page area (⌥⇧S)"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></button>
    <button class="hb" data-act="info" title="About & shortcuts"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/></svg></button>
    <button class="hb" data-act="collapse" title="Collapse">–</button>
    <button class="hb" data-act="close" title="Close (Alt+Shift+R)">×</button>
  </div>
  <div class="about">
    <div class="keys">
      <kbd>⌥⇧R</kbd><span>Show / hide panel</span>
      <kbd>⌥⇧S</kbd><span>Screenshot page area</span>
    </div>
    <div class="arow">
      <button class="btn settings">Settings</button>
      <a class="donate" href="${LINKS.donate}" target="_blank" rel="noopener">♥ Donate</a>
    </div>
    <a class="credit" href="${LINKS.site}" target="_blank" rel="noopener">Created by <img src="${chrome.runtime.getURL('logo.svg')}" alt=""><span class="wm">${WORDMARK_HTML}</span></a>
  </div>
  <div class="body">
    <div class="seg"><button data-mode="content">Content only</button><button data-mode="window">Whole window</button></div>
    <div class="big"></div>
    <div class="meta"></div>
    <div class="lbl">Size</div>
    <select class="device"><option value="">Responsive (custom size)</option>${groups}</select>
    <div class="row">
      <input type="number" class="w" min="100"><span>×</span><input type="number" class="h" min="100">
      <button class="btn rotate" title="Rotate">⟲</button>
      <button class="btn apply">Apply</button>
    </div>
    <button class="btn shot" title="Alt+Shift+S">Screenshot page area <span class="key">⌥⇧S</span></button>
    <div class="status"></div>
    <details class="opts" open>
      <summary>Save as <b class="outsum"></b> ▾</summary>
      <label class="chk"><input type="checkbox" data-out="raw"> Raw: lossless PNG</label>
      <div class="row">
        <label class="chk"><input type="checkbox" data-out="webp"> WebP</label>
        <label class="chk"><input type="checkbox" data-out="jpg"> JPEG</label>
      </div>
      <div class="row">Web size
        <select data-out="scale"><option value="1">1× (CSS px)</option><option value="2">2× (Retina)</option></select>
      </div>
      <div class="row">Quality <input type="range" min="50" max="95" step="1" data-out="q"><span class="qv"></span></div>
      <div class="saveto">Save to <b class="folder"></b><button class="change">Change…</button></div>
    </details>
    <label class="chk"><input type="checkbox" class="badgechk"> Size badge while resizing when panel is closed</label>
  </div>
</div>
<div class="badge"></div>`;
    const q = (s) => root.querySelector(s);
    el = { panel: q('.panel'), head: q('.head'), mini: q('.mini'), big: q('.big'), meta: q('.meta'), seg: q('.seg'),
      device: q('.device'), w: q('.w'), h: q('.h'), rotate: q('.rotate'), apply: q('.apply'), shot: q('.shot'), status: q('.status'),
      badgechk: q('.badgechk'), outs: [...root.querySelectorAll('[data-out]')], outsum: q('.outsum'), qv: q('.qv'), folder: q('.folder'), change: q('.change'), about: q('.about'), info: q('[data-act=info]'), settings: q('.settings'), badge: q('.badge') };
    document.documentElement.appendChild(host);
    wire();
  }

  // --- numbers --------------------------------------------------------------
  function sizes() {
    const z = info.zoom || 1;
    const content = { w: Math.round(innerWidth * z), h: Math.round(innerHeight * z) };
    const win = info.win ? { w: info.win.w, h: info.win.h } : { w: outerWidth, h: outerHeight };
    return { content, win, dpr: devicePixelRatio / z, z };
  }

  function render() {
    if (!host) return;
    const s = sizes();
    const cur = S.mode === 'content' ? s.content : s.win;
    const txt = `${cur.w} × ${cur.h}`;
    el.big.textContent = txt;
    el.mini.textContent = S.collapsed ? txt : '';
    const bits = [S.mode === 'content' ? `window ${s.win.w} × ${s.win.h}` : `content ${s.content.w} × ${s.content.h}`];
    if (s.dpr !== 1) bits.push(`shot ${Math.round(s.content.w * s.dpr)}×${Math.round(s.content.h * s.dpr)}px @${+s.dpr.toFixed(2)}x`);
    if (s.z !== 1) bits.push(`zoom ${Math.round(s.z * 100)}%`);
    el.meta.textContent = bits.join(' · ');
    for (const b of el.seg.children) b.classList.toggle('on', b.dataset.mode === S.mode);
    el.badge.textContent = `${s.content.w} × ${s.content.h}`;
  }

  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    const r = await send({ type: 'info' });
    refreshing = false;
    if (r) { info = r; render(); }
  }

  // --- panel state ----------------------------------------------------------
  function place() {
    const r = el.panel.getBoundingClientRect();
    const w = r.width || 290, h = r.height || 60;
    let { x, y } = S.pos || { x: innerWidth - w - 16, y: 16 };
    x = Math.max(4, Math.min(x, innerWidth - w - 4));
    y = Math.max(4, Math.min(y, innerHeight - Math.min(h, 44) - 4));
    el.panel.style.left = x + 'px';
    el.panel.style.top = y + 'px';
  }

  function renderOut() {
    const o = S.out;
    for (const i of el.outs) {
      const k = i.dataset.out;
      if (i.type === 'checkbox') i.checked = !!o[k]; else if (document.activeElement !== host || i.type !== 'range') i.value = o[k];
    }
    el.qv.textContent = o.q;
    el.folder.textContent = S.folderName || 'Downloads › Viewport Ruler';
    el.folder.title = el.folder.textContent;
    const img = [o.raw && 'PNG', o.webp && 'WebP', o.jpg && 'JPEG'].filter(Boolean);
    const web = o.webp || o.jpg;
    el.outsum.textContent = (img.join(' · ') || 'PNG') + (web ? ` · ${o.scale}× · q${o.q}` : '');
  }

  function applyState() {
    if (!host && !S.panelOpen) return;
    if (!host) build();
    el.panel.style.display = S.panelOpen ? 'block' : 'none';
    el.panel.classList.toggle('collapsed', S.collapsed);
    el.badgechk.checked = S.badge;
    renderOut();
    if (document.activeElement !== host) {
      el.w.value = S.lastW; el.h.value = S.lastH; el.device.value = S.device;
    }
    if (S.panelOpen) { el.badge.style.display = 'none'; place(); refresh(); }
    render();
  }

  function status(text, kind = '') { el.status.textContent = text; el.status.className = 'status ' + kind; }

  async function apply() {
    const W = +el.w.value, H = +el.h.value;
    if (!W || !H) return;
    const d = findDevice(el.device.value);
    save({ lastW: W, lastH: H, device: d?.name || '' });
    if (d?.ua) { status('Opening device preview…'); await send({ type: 'preview', name: d.name, W, H, ua: d.ua }); return status(''); }
    status('Resizing…');
    const r = await send({ type: 'resize', W, H, mode: S.mode, name: d?.name });
    if (!r) return status('Extension was reloaded. Refresh this page.', 'err');
    if (r.ok) status(`Exactly ${W} × ${H} (${S.mode === 'content' ? 'content' : 'window'}).`, 'ok');
    else if (r.got) status(r.tooBig
      ? `Doesn’t fit on this screen. The most that fits is ${r.got.w} × ${r.got.h} (Dock and browser bars take the rest). Hide the Dock or pick a smaller size.`
      : `The browser won’t make the window that small. Closest is ${r.got.w} × ${r.got.h}. For phone sizes pick a device.`, 'err');
    else status(r.error || 'Couldn’t resize.', 'err');
    refresh();
  }

  // Hide our own UI, capture the visible page area, show it again.
  async function shot() {
    const s = sizes();
    if (host) host.style.display = 'none';
    // Give the browser time to repaint without the panel before capturing.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => setTimeout(r, 150));
    const r = await send({ type: 'shot', size: `${s.content.w}x${s.content.h}`, w: s.content.w });
    if (host) host.style.display = '';
    const msg = r?.ok ? `Saved ${r.kinds.join(' + ')} → ${r.label}${r.locked ? ' (folder access needs renewing: Save as → Change…)' : ''}` : (r?.error || 'Screenshot failed. Refresh the page and try again.');
    if (S.panelOpen) return status(msg, r?.ok && !r.locked ? 'ok' : 'err');
    if (!host) build();
    el.badge.textContent = r?.ok ? 'Screenshot saved ✓' : 'Screenshot failed';
    el.badge.style.display = 'block';
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => (el.badge.style.display = 'none'), 1600);
  }

  function wire() {
    el.shot.addEventListener('click', shot);
    el.change.addEventListener('click', () => send({ type: 'openOptions' }));
    el.settings.addEventListener('click', () => send({ type: 'openOptions' }));
    for (const i of el.outs) {
      const ev = i.type === 'range' ? 'input' : 'change';
      i.addEventListener(ev, () => {
        const k = i.dataset.out;
        const v = i.type === 'checkbox' ? i.checked : +i.value;
        save({ out: { ...S.out, [k]: v } });
        renderOut();
      });
    }
    el.head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a')) return;
      const r = el.panel.getBoundingClientRect();
      const ox = e.clientX - r.left, oy = e.clientY - r.top;
      el.head.setPointerCapture(e.pointerId);
      const move = (ev) => { S.pos = { x: ev.clientX - ox, y: ev.clientY - oy }; place(); };
      const up = () => {
        el.head.removeEventListener('pointermove', move);
        el.head.removeEventListener('pointerup', up);
        save({ pos: { x: parseInt(el.panel.style.left), y: parseInt(el.panel.style.top) } });
      };
      el.head.addEventListener('pointermove', move);
      el.head.addEventListener('pointerup', up);
    });
    el.head.addEventListener('click', (e) => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'close') save({ panelOpen: false });
      if (act === 'collapse') save({ collapsed: !S.collapsed });
      if (act === 'info') { const open = el.about.classList.toggle('open'); el.info.classList.toggle('on', open); return place(); }
      if (act === 'shot') return shot();
      applyState();
    });
    el.seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) { save({ mode: b.dataset.mode }); render(); }
    });
    el.device.addEventListener('change', () => {
      const d = findDevice(el.device.value);
      if (d) { el.w.value = d.w; el.h.value = d.h; apply(); } else save({ device: '' });
    });
    for (const i of [el.w, el.h]) {
      i.addEventListener('input', () => { el.device.value = ''; });
      i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') apply(); });
    }
    el.rotate.addEventListener('click', () => { [el.w.value, el.h.value] = [el.h.value, el.w.value]; apply(); });
    el.apply.addEventListener('click', apply);
    el.badgechk.addEventListener('change', () => save({ badge: el.badgechk.checked }));
  }

  // --- events ---------------------------------------------------------------
  addEventListener('resize', () => {
    if (S.panelOpen) { render(); place(); refresh(); return; }
    if (!S.badge) return;
    if (!host) build();
    render();
    el.badge.style.display = 'block';
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => (el.badge.style.display = 'none'), 1200);
  });

  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg.type === 'ping') reply(true);
    if (msg.type === 'refresh' && S.panelOpen) refresh();
    if (msg.type === 'doShot') { shot(); reply(true); }
  });

  chrome.storage.onChanged.addListener((c) => {
    for (const k in c) if (k in S) S[k] = c[k].newValue;
    applyState();
  });

  chrome.storage.sync.get(S, (s) => { Object.assign(S, s); applyState(); });
})();
