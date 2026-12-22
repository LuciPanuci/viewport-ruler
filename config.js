// TechLads brand + links, used by every page of the extension.
// Wordmark colours from techladsweb Logo.tsx.
const LINKS = {
  site: 'https://techlads.eu',
  donate: 'https://ko-fi.com/lucipanuci',
};

// Neutral greys + black/white controls. Brand colour only as small accents:
// teal for success text, orange for Donate.
const BRAND_CSS = `
  --teal:#3f8f84; --orange:#f29f05;
  --bg:#ffffff; --fg:#18181b; --muted:#71717a; --field:#f4f4f5; --field2:#e4e4e7;
  --accent:#18181b; --accent-fg:#ffffff; --apply:#326f66; --apply-fg:#ffffff; --chk:#18181b; --on:#18181b; --err:#b45309; --ok:#3f8f84;
`;
const BRAND_CSS_DARK = `
  --bg:#1c1c1e; --fg:#f4f4f5; --muted:#a1a1aa; --field:#2a2a2d; --field2:#3f3f46;
  --accent:#f4f4f5; --accent-fg:#18181b; --apply:#5da399; --apply-fg:#111113; --chk:#3f3f46; --on:#f4f4f5; --err:#f29f05; --ok:#5da399;
`;

// "tech" orange + "lads" teal, as on techlads.eu
const WORDMARK_HTML = '<span style="color:#f29f05">tech</span><span style="color:#5da399">lads</span>';
