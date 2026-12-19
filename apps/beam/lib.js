// Beam — small pure helpers (no DOM, no network), kept apart so they can be
// tested on their own.

// ---------- sizes, times, codes ----------

export function formatBytes(n) {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1000) return `${n} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n;
  let i = -1;
  do { v /= 1000; i++; } while (v >= 1000 && i < units.length - 1);
  return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)} ${units[i]}`;
}

export function formatSpeed(bytesPerSec) {
  return `${formatBytes(bytesPerSec)}/s`;
}

// "about 3 min left" style; null when it can't be estimated yet.
export function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds < 5) return 'a few seconds left';
  if (seconds < 60) return `about ${Math.round(seconds / 5) * 5} s left`;
  if (seconds < 3600) return `about ${Math.round(seconds / 60)} min left`;
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return `about ${h} h ${m} min left`;
}

export function formatClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatCode(code) {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

// Accepts "482913", "482 913", "482-913"; returns "482913" or null.
export function parseCode(input) {
  const digits = String(input || '').replace(/[\s-]/g, '');
  return /^\d{6}$/.test(digits) ? digits : null;
}

// ---------- file names ----------

// Names arrive from the other device, so treat them as hostile: no path
// separators, no control characters, nothing Windows refuses, nothing that
// hides as a dotfile, and a sane length (keeping the extension).
export function sanitizeName(name) {
  let s = String(name == null ? '' : name).normalize('NFC');
  s = s.replace(/[\u0000-\u001f\u007f-\u009f<>:"/\\|?*‪-‮⁦-⁩]/g, '_');
  s = s.replace(/^[\s.]+|[\s.]+$/g, '');
  if (!s) s = 'file';
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(s)) s = `_${s}`;
  const chars = Array.from(s);
  if (chars.length > 180) {
    const m = s.match(/(\.[^.\s]{1,12})$/);
    const ext = m ? m[1] : '';
    s = chars.slice(0, 180 - ext.length).join('') + ext;
  }
  return s;
}

// "photo.jpg" -> "photo (2).jpg"
export function numberedName(name, n) {
  const m = name.match(/^(.*?)(\.[^.]{1,12})?$/);
  return `${m[1]} (${n})${m[2] || ''}`;
}

// ---------- safety symbols ----------
//
// Both browsers know two DTLS certificate fingerprints: their own and the
// one the other side presented. Hashing the pair (sorted, so both sides get
// the same order) gives four symbols. If anyone sat in the middle of the
// handshake — even the signalling server — each side would be talking to the
// intruder's certificate, the pairs would differ, and so would the symbols.

export const SYMBOLS = [
  ['🍎', 'apple'], ['🍌', 'banana'], ['🍇', 'grapes'], ['🍉', 'melon'],
  ['🍋', 'lemon'], ['🍒', 'cherries'], ['🍓', 'strawberry'], ['🍍', 'pineapple'],
  ['🥭', 'mango'], ['🥥', 'coconut'], ['🥑', 'avocado'], ['🍆', 'aubergine'],
  ['🥕', 'carrot'], ['🌽', 'corn'], ['🌶️', 'chilli'], ['🥒', 'cucumber'],
  ['🍄', 'mushroom'], ['🥜', 'peanut'], ['🌰', 'chestnut'], ['🍞', 'bread'],
  ['🧀', 'cheese'], ['🥚', 'egg'], ['🍳', 'frying pan'], ['🥞', 'pancakes'],
  ['🍕', 'pizza'], ['🍔', 'burger'], ['🌮', 'taco'], ['🍚', 'rice'],
  ['🍛', 'curry'], ['🍜', 'noodles'], ['🍣', 'sushi'], ['🍩', 'doughnut'],
  ['🍪', 'cookie'], ['🎂', 'cake'], ['🍫', 'chocolate'], ['🍬', 'sweet'],
  ['🍯', 'honey'], ['🥛', 'milk'], ['☕', 'coffee'], ['🍵', 'tea'],
  ['🧂', 'salt'], ['🥄', 'spoon'], ['🍴', 'fork and knife'], ['🫖', 'teapot'],
  ['🌻', 'sunflower'], ['🌵', 'cactus'], ['🌴', 'palm tree'], ['🍀', 'clover'],
  ['🍁', 'maple leaf'], ['🌙', 'moon'], ['⭐', 'star'], ['☀️', 'sun'],
  ['🌈', 'rainbow'], ['❄️', 'snowflake'], ['🔥', 'fire'], ['💧', 'droplet'],
  ['🐘', 'elephant'], ['🐢', 'turtle'], ['🐝', 'bee'], ['🦋', 'butterfly'],
  ['🐟', 'fish'], ['🦉', 'owl'], ['🐈', 'cat'], ['🐕', 'dog'],
];

// "a=fingerprint:sha-256 AB:CD:..." -> "sha-256 AB:CD:..." (normalised)
export function parseFingerprint(sdp) {
  const m = String(sdp || '').match(/^a=fingerprint:(\S+)\s+([0-9A-Fa-f:]+)\s*$/m);
  return m ? `${m[1].toLowerCase()} ${m[2].toUpperCase()}` : null;
}

// Returns four [emoji, word] pairs, or null if a fingerprint is missing.
export async function safetySymbols(fpA, fpB, subtle = globalThis.crypto && globalThis.crypto.subtle) {
  if (!fpA || !fpB || !subtle) return null;
  const input = `beam-sas-v1\n${[fpA, fpB].sort().join('\n')}`;
  const digest = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(input)));
  return symbolsFromBytes(digest);
}

// 24 bits -> four 6-bit indexes into SYMBOLS.
export function symbolsFromBytes(bytes) {
  const n = (bytes[0] << 16) | (bytes[1] << 8) | bytes[2];
  return [18, 12, 6, 0].map((shift) => SYMBOLS[(n >> shift) & 63]);
}

// ---------- device names ----------

// A friendly label for the other screen: "iPhone · Safari".
export function deviceLabel(ua, maxTouchPoints = 0) {
  ua = String(ua || '');
  let device = 'Computer';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) device = 'iPad';
  else if (/iPhone|iPod/.test(ua)) device = 'iPhone';
  else if (/Android/.test(ua)) device = /Mobile/.test(ua) ? 'Android phone' : 'Android tablet';
  else if (/CrOS/.test(ua)) device = 'Chromebook';
  else if (/Windows/.test(ua)) device = 'Windows PC';
  else if (/Macintosh|Mac OS X/.test(ua)) device = 'Mac';
  else if (/Linux/.test(ua)) device = 'Linux PC';

  let browser = 'browser';
  if (/EdgA?\/|EdgiOS\//.test(ua)) browser = 'Edge';
  else if (/OPR\/|OPiOS\//.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser\//.test(ua)) browser = 'Samsung Internet';
  else if (/FxiOS\/|Firefox\//.test(ua)) browser = 'Firefox';
  else if (/CriOS\/|Chrome\//.test(ua)) browser = 'Chrome';
  else if (/Safari\//.test(ua)) browser = 'Safari';

  return `${device} · ${browser}`;
}

// Text that came from the other device and will be shown on screen.
export function cleanLabel(s, max = 40) {
  const t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f‪-‮⁦-⁩]/g, '').trim();
  return Array.from(t).slice(0, max).join('') || 'the other device';
}

// ---------- incoming offer validation ----------

export const MAX_FILES_PER_OFFER = 500;

// Returns a clean list of {name, size, type} or null if the offer is malformed.
export function validateOffer(files) {
  if (!Array.isArray(files) || files.length === 0 || files.length > MAX_FILES_PER_OFFER) return null;
  const out = [];
  for (const f of files) {
    if (!f || typeof f !== 'object') return null;
    if (!Number.isSafeInteger(f.size) || f.size < 0) return null;
    out.push({
      name: sanitizeName(typeof f.name === 'string' ? f.name.slice(0, 1000) : ''),
      size: f.size,
      type: typeof f.type === 'string' && /^[\w.+-]+\/[\w.+-]+$/.test(f.type) ? f.type : '',
    });
  }
  return out;
}
