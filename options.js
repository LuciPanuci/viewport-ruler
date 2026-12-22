const $ = (id) => document.getElementById(id);

$('brand').textContent = `:root{${BRAND_CSS}} @media (prefers-color-scheme: dark){:root{${BRAND_CSS_DARK}}}`;
$('wm2').innerHTML = WORDMARK_HTML;
$('made').href = LINKS.site;
$('donate').href = LINKS.donate;

async function render() {
  const st = await folderStatus();
  const root = st.mode === 'folder' ? st.name : 'Downloads/Viewport Ruler';
  $('where').textContent = st.mode === 'folder' ? st.name : 'Downloads › Viewport Ruler';
  $('reset').style.display = st.mode === 'folder' ? '' : 'none';
  $('warn').style.display = st.mode === 'folder' && !st.granted ? 'block' : 'none';
  $('allow').style.display = st.mode === 'folder' && !st.granted ? '' : 'none';
  $('tree').innerHTML =
`<b>${root}/</b>
  techlads.eu/
    Services TechLads/
      Raw/   1440x900 - 2026-12-22 22.40.01.png   <span>lossless, 2×</span>
      Web/   1440x900 - 2026-12-22 22.40.01.webp  <span>1×, compressed</span>
             1440x900 - 2026-12-22 22.40.01.jpg`;
}

async function setFolder(handle) {
  await kv('folder', handle || null);
  await chrome.storage.sync.set({ folderName: handle ? handle.name : '' });
  render();
}

$('pick').onclick = async () => {
  try {
    const h = await showDirectoryPicker({ id: 'viewport-ruler', mode: 'readwrite', startIn: 'pictures' });
    await setFolder(h);
  } catch (e) {
    if (e.name !== 'AbortError') alert('Couldn’t use that folder: ' + e.message);
  }
};
$('reset').onclick = () => setFolder(null);
$('allow').onclick = async () => {
  const st = await folderStatus();
  if (st.handle) await st.handle.requestPermission({ mode: 'readwrite' });
  render();
};

render();
