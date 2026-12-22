// Sizes are CSS px, portrait, taken from Chrome DevTools' built-in device list
// (devtools-frontend/front_end/models/emulation/EmulatedDevices.ts).
// ua: which user agent the preview tab sends. null = real window resize, no preview.
const UAS = {
  ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidTab: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  nest: 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 CrKey/1.54.250320',
  desktop: null,
};
const MOBILE_UAS = new Set(['ios', 'android']);

const DEVICE_GROUPS = [
  { label: 'Mobile', items: [
    ['iPhone SE', 375, 667, 'ios'],
    ['iPhone 16', 393, 852, 'ios'],
    ['iPhone 16 Pro Max', 440, 956, 'ios'],
    ['Pixel 9', 412, 924, 'android'],
    ['Pixel 9 Pro', 427, 952, 'android'],
    ['Pixel 10', 412, 924, 'android'],
    ['Samsung Galaxy A55', 360, 800, 'android'],
  ]},
  { label: 'Foldables', items: [
    ['Pixel 9 Pro Fold', 412, 922, 'android'],
    ['Galaxy Z Fold 6', 412, 968, 'android'],
  ]},
  { label: 'Tablets & Desktops', items: [
    ['iPad Mini', 768, 1024, 'ipad'],
    ['iPad Pro 13', 1032, 1376, 'ipad'],
    ['Surface Pro 10', 960, 1440, 'windows'],
  ]},
  { label: 'Smart Displays', items: [
    ['Nest Hub Max', 1280, 800, 'nest'],
  ]},
  { label: 'Desktop window (real resize)', items: [
    ['Desktop 1280 × 800', 1280, 800, null],
    ['Desktop 1366 × 768', 1366, 768, null],
    ['Desktop 1440 × 900', 1440, 900, null],
    ['Desktop 1536 × 864', 1536, 864, null],
    ['Desktop 1920 × 1080', 1920, 1080, null],
  ]},
  { label: 'More devices', items: [
    ['iPhone XR', 414, 896, 'ios'],
    ['iPhone 12 Pro', 390, 844, 'ios'],
    ['iPhone 14', 390, 844, 'ios'],
    ['iPhone 14 Plus', 428, 926, 'ios'],
    ['iPhone 14 Pro', 393, 852, 'ios'],
    ['iPhone 14 Pro Max', 430, 932, 'ios'],
    ['iPhone 15', 393, 852, 'ios'],
    ['iPhone 15 Plus', 430, 932, 'ios'],
    ['iPhone 15 Pro', 393, 852, 'ios'],
    ['iPhone 15 Pro Max', 430, 932, 'ios'],
    ['iPhone 16e', 390, 844, 'ios'],
    ['iPhone 16 Plus', 430, 932, 'ios'],
    ['iPhone 16 Pro', 402, 874, 'ios'],
    ['Pixel 7', 412, 915, 'android'],
    ['Pixel 8', 412, 915, 'android'],
    ['Pixel 8 Pro', 448, 997, 'android'],
    ['Pixel 8a', 412, 915, 'android'],
    ['Pixel 9 Pro XL', 448, 997, 'android'],
    ['Samsung Galaxy S8+', 360, 740, 'android'],
    ['Samsung Galaxy S20 Ultra', 412, 915, 'android'],
    ['Samsung Galaxy A51/71', 412, 914, 'android'],
    ['Galaxy Z Fold 5', 344, 882, 'android'],
    ['Surface Duo', 540, 720, 'android'],
    ['Moto G4', 360, 640, 'android'],
    ['Moto G Power', 412, 823, 'android'],
    ['JioPhone 2', 240, 320, 'android'],
    ['Galaxy Tab S4', 712, 1138, 'androidTab'],
    ['Surface Pro 7', 912, 1368, 'windows'],
    ['Asus Zenbook Fold', 853, 1280, 'windows'],
    ['Laptop with touch', 1280, 950, null],
    ['Laptop with HiDPI screen', 1440, 900, null],
    ['Laptop with MDPI screen', 1280, 800, null],
  ]},
];

const ALL_DEVICES = DEVICE_GROUPS.flatMap((g) => g.items.map(([name, w, h, ua]) => ({ name, w, h, ua })));
const findDevice = (name) => ALL_DEVICES.find((d) => d.name === name);

// Downloads/Viewport Ruler/<site>/<page title>/<Raw|Web>/<WxH> [device] - <date time>.<ext>
function shotPath(url, title, size, device, ext = 'png', sub = '', when = new Date()) {
  const clean = (v) => (v || '').replace(/[\\/:*?"<>|\u0000-\u001f~]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^\.+|\.+$/g, '').slice(0, 80);
  let site = 'Other';
  try {
    const u = new URL(url);
    site = u.protocol === 'file:' ? 'Local files' : u.host.replace(/^www\./, '').replace(':', ' port ');
  } catch {}
  const d = when;
  const p = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`;
  const name = [size, device && device !== 'Responsive' ? clean(device) : ''].filter(Boolean).join(' ');
  return `Viewport Ruler/${clean(site) || 'Other'}/${clean(title) || 'Untitled'}/${sub ? sub + '/' : ''}${name ? name + ' - ' : ''}${stamp}.${ext}`;
}
