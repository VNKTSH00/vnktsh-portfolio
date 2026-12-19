// Beam — send files straight from one browser to another nearby.
//
// How it fits together:
//   1. Signalling. Two browsers can't find each other on their own, so a tiny
//      server (beam-signal, a Cloudflare Worker) pairs them by a 6-digit code
//      and passes the WebRTC handshake between them. It never sees files.
//   2. WebRTC. The browsers then open a direct, DTLS-encrypted data channel.
//      On the same Wi-Fi that path stays inside the local network. There is
//      no TURN relay: if a direct path can't be made, Beam says so rather than
//      quietly routing files through someone's server.
//   3. Safety check. Both screens show four symbols derived from both sides'
//      encryption fingerprints. They match only if nobody is in the middle.
//   4. Transfer. Files are read in 16-64 KB slices and streamed in order.
//      The receiver writes each slice to disk as it lands (a folder you pick,
//      or this site's private browser storage), and acknowledges what it has
//      written, so neither side ever holds a large file in memory.

import {
  formatBytes, formatSpeed, formatEta, formatClock, formatCode, parseCode,
  sanitizeName, numberedName, parseFingerprint, safetySymbols, deviceLabel,
  cleanLabel, validateOffer, MAX_FILES_PER_OFFER,
} from './lib.js';
import { qrSvg } from './qr.js';

// ---------- settings ----------

const SIGNAL_URL = (document.querySelector('meta[name="beam-signal"]')?.content || '').trim();
// STUN only tells each browser its public address, which helps when the two
// can't resolve each other's local (mDNS) names. It carries no file data.
const ICE_SERVERS = [{ urls: 'stun:stun.cloudflare.com:3478' }];
const CONNECT_TIMEOUT_MS = 25000;
const GAVE_UP_MS = 10000;         // a guest leaving after this long gave up, rather than changed their mind
const WINDOW = 16 * 1024 * 1024;      // bytes sent but not yet written by the receiver
const HIGH_WATER = 4 * 1024 * 1024;   // pause sending when the channel buffer is this full
const LOW_WATER = 1024 * 1024;
const ACK_EVERY = 1024 * 1024;
const OPFS_ROOT = 'beam-incoming';
const TAB = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');
const OPFS_DIR = [OPFS_ROOT, TAB]; // this tab's own folder, so two Beam tabs never clear each other's files
const SPACE_MARGIN = 64 * 1024 * 1024;
const ME = deviceLabel(navigator.userAgent, navigator.maxTouchPoints);
const BROWSER = ME.split(' · ')[1].replace(/^browser$/, 'your browser');

const $ = (id) => document.getElementById(id);
const VIEWS = ['setup', 'start', 'hosting', 'connecting', 'verify', 'connected', 'error'];

let S = null;            // the current session (one pairing), or null
let wakeLock = null;
let wakePending = false;

// ---------- views ----------

function show(view) {
  for (const v of VIEWS) $(`view-${v}`).hidden = v !== view;
}

function announce(text) {
  $('beam-live').textContent = text;
}

const ERRORS = {
  'no-room': ['No room with that code',
    'Check the six digits, or ask for a fresh code. Codes stop working after 10 minutes, or as soon as the device that made them leaves.'],
  'room-full': ['That code is already in use',
    'Another device has joined that room. Ask for a new code.'],
  expired: ['The code expired',
    'Codes last 10 minutes. Make a new one when both devices are ready.'],
  noroute: ['The two devices couldn’t reach each other',
    'Make sure both are on the same Wi-Fi and any VPN is off. If the other one is an Android phone, open its Settings → Apps → its browser (such as Chrome) → Permissions → Nearby devices, and choose Allow. Guest, office, school and hotel Wi-Fi often keeps devices apart too.'],
  'noroute-android': ['One setting to check on this device',
    `Newer Android versions ask before an app can reach other devices on your Wi-Fi. Open Settings → Apps → ${BROWSER} → Permissions → Nearby devices, choose Allow, then start again. Beam only uses it to reach the device you pair with. Already allowed? Make sure both are on the same Wi-Fi and any VPN is off.`],
  server: ['Couldn’t reach Beam',
    'Both devices need internet for a moment to find each other. Check the connection and try again.'],
  mismatch: ['Disconnected to be safe',
    'The symbols didn’t match, so something may have been between your two devices. Nothing was sent. Try again, and if it happens again, use a different network.'],
  'mismatch-remote': ['Disconnected to be safe',
    'The other device said the symbols didn’t match, so something may have been between you. Nothing was sent. Try again, and if it happens again, use a different network.'],
  'peer-left': ['The other device left',
    'Files that finished are still below. Start again to send more.'],
  lost: ['The connection dropped',
    'Unfinished transfers stopped. Files that finished are still below. Start again to send more. Keeping both screens on helps.'],
  insecure: ['Beam needs a secure page',
    'Open it at https://vnktsh.com/apps/beam/. Over plain http (for example a 192.168… address) browsers switch off the encryption tools Beam relies on.'],
  unsupported: ['This browser can’t run Beam',
    'Beam needs WebRTC, which every current version of Chrome, Edge, Firefox and Safari has. Try updating, or open this page in one of those.'],
};

function showError(key, detail = '') {
  const [title, text] = ERRORS[key] || ERRORS.server;
  $('error-title').textContent = title;
  $('error-text').textContent = text;
  $('error-icon-setting').hidden = key !== 'noroute-android';
  $('error-icon').hidden = key === 'noroute-android';
  $('error-detail').textContent = detail;
  $('error-detail').hidden = !detail;
  show('error');
  announce(title);
}

// ---------- session lifecycle ----------

function newSession(role) {
  return {
    role, ws: null, pc: null, dc: null, code: null,
    connected: false, ended: false, lastError: null,
    pendingCandidates: [], sigChain: Promise.resolve(),
    timers: new Set(), verifiedLocal: false, verifiedRemote: false,
    peerName: 'the other device', chunk: 16384,
    diag: { stage: 'starting', here: new Set(), there: new Set(), ice: 'new', started: Date.now() },
    sendQueue: [], sending: null, recv: null, waiters: [],
  };
}

function later(fn, ms) {
  const s = S;
  const id = setTimeout(() => { s.timers.delete(id); if (!s.ended) fn(); }, ms);
  s.timers.add(id);
  return id;
}

function startHost() {
  if (!preflight()) return;
  S = newSession('host');
  $('connecting-text').textContent = 'Making a room…';
  show('connecting');
  openSignal('host');
}

function startJoin(code) {
  if (!preflight()) return;
  S = newSession('guest');
  $('connecting-text').textContent = `Looking for room ${formatCode(code)}…`;
  show('connecting');
  openSignal('guest', code);
}

function preflight() {
  if (!SIGNAL_URL) { show('setup'); return false; }
  if (!window.RTCPeerConnection) { showError('unsupported'); return false; }
  if (!crypto.subtle) { showError('insecure'); return false; }
  endSession(true);
  return true;
}

// Ends the pairing. Transfers still running fail; finished ones stay listed.
// With flush, the channel stays open a moment so a last message gets out.
function endSession(notifyPeer, flush = notifyPeer) {
  if (!S) return;
  const s = S;
  S = null;
  s.ended = true;
  if (notifyPeer) sendMsg(s, { t: 'bye' });
  for (const t of transfers.values()) {
    if (t.session === s && LIVE.has(t.status)) {
      setStatus(t, 'failed', 'Disconnected before it finished');
      abortSink(t);
    }
  }
  for (const w of s.waiters) w(true);
  s.waiters = [];
  for (const id of s.timers) clearTimeout(id);
  closeSignal(s);
  const closeAll = () => {
    try { s.dc && s.dc.close(); } catch { /* closed */ }
    try { s.pc && s.pc.close(); } catch { /* closed */ }
  };
  if (flush && s.connected) setTimeout(closeAll, 400); else closeAll();
  updateWakeLock();
}

function fail(key, flush = false) {
  // Android 17 and later keep an app off the local network until it has the
  // Nearby devices permission, and fail silently. A page can't read that
  // permission, so on Android the error leads with where to find it.
  if (key === 'noroute' && ME.startsWith('Android')) key = 'noroute-android';
  const detail = S && DIAG_ERRORS.has(key) ? diagText(S) : '';
  endSession(false, flush);
  showError(key, detail);
}

// ---------- troubleshooting details ----------
// What the error screen prints under the message, so a failed attempt says
// how far it got: which step, which kinds of address each side offered, and
// where the connection check stopped. Addresses themselves are never shown.

const DIAG_ERRORS = new Set(['noroute', 'noroute-android', 'lost', 'server']);

function candKind(c) {
  const str = typeof c === 'string' ? c : (c && c.candidate) || '';
  const parts = str.split(' ');
  const i = parts.indexOf('typ');
  if (i < 0) return null;
  const type = parts[i + 1];
  const addr = parts[4] || '';
  if (type === 'host') return addr.endsWith('.local') ? 'local' : (addr.includes(':') ? 'local-v6' : 'local-ip');
  if (type === 'srflx') return addr.includes(':') ? 'public-v6' : 'public-v4';
  return type; // prflx or relay
}

function diagText(s) {
  const d = s.diag;
  const list = (set) => (set.size ? [...set].sort().join(', ') : 'none');
  const secs = Math.round((Date.now() - d.started) / 1000);
  return `Details: ${s.role} · reached "${d.stage}" · check ${d.ice} after ${secs}s · `
    + `this device offered ${list(d.here)} · the other offered ${list(d.there)} · ${ME}`;
}

// ---------- signalling ----------

function openSignal(role, code) {
  const s = S;
  let url;
  try {
    url = new URL(SIGNAL_URL);
  } catch {
    fail('server');
    return;
  }
  url.searchParams.set('role', role);
  if (code) url.searchParams.set('code', code);
  let ws;
  try {
    ws = new WebSocket(url.href); // throws at once if the page's CSP blocks the address
  } catch {
    fail('server');
    return;
  }
  s.ws = ws;
  ws.onmessage = (e) => {
    let msg;
    try { msg = JSON.parse(e.data); } catch { return; }
    if (S === s) onSignal(msg);
  };
  ws.onclose = (e) => {
    if (S !== s || s.ws !== ws || s.connected) return;
    // Once the handshake is under way, the host hanging up on the matchmaker
    // (it does so the moment it connects) isn't a failure; the connect
    // timeout decides.
    if (s.pc && !s.lastError) { s.ws = null; return; }
    const byCode = { 4004: 'no-room', 4009: 'room-full', 4008: 'expired' };
    fail(s.lastError || byCode[e.code] || 'server');
  };
}

function closeSignal(s) {
  const ws = s.ws;
  s.ws = null;
  if (ws) { try { ws.close(1000, 'done'); } catch { /* closed */ } }
}

function sendSignal(data) {
  if (S && S.ws && S.ws.readyState === WebSocket.OPEN) S.ws.send(JSON.stringify({ t: 'signal', data }));
}

function onSignal(msg) {
  switch (msg.t) {
    case 'room':
      S.diag.stage = 'room made';
      if (S.role === 'host' && /^\d{6}$/.test(msg.code)) showHosting(msg.code, msg.expiresIn);
      break;
    case 'joined':
      S.diag.stage = 'joined room';
      $('connecting-text').textContent = 'Found the room. Connecting…';
      startPeer(false);
      break;
    case 'peer-joined':
      S.diag.stage = 'other device joined';
      $('connecting-text').textContent = 'Someone joined. Connecting…';
      show('connecting');
      startPeer(true);
      break;
    case 'peer-left':
      if (!S.connected && S.role === 'host') {
        // Gone after a long fruitless check means their side gave up first,
        // so explain it here too instead of quietly waiting again.
        if (S.pc && performance.now() - S.peerStarted > GAVE_UP_MS) { fail('noroute'); break; }
        // They left (or reloaded) before we connected: wait for them again.
        resetPeer();
        show('hosting');
        $('host-status').textContent = 'They left before connecting. The code still works.';
      }
      break;
    case 'signal':
      if (msg.data && typeof msg.data === 'object') {
        S.sigChain = S.sigChain.then(() => handleSignal(msg.data)).catch(() => fail('noroute'));
      }
      break;
    case 'error':
      S.lastError = msg.reason;
      break;
    default:
  }
}

function showHosting(code, expiresIn) {
  S.code = code;
  const link = `${location.origin}${location.pathname}#join=${code}`;
  S.link = link;
  $('room-code').textContent = formatCode(code);
  $('room-link').textContent = link.replace(/^https?:\/\//, '');
  $('room-qr').innerHTML = qrSvg(link);
  $('host-status').textContent = 'Waiting for the other device…';
  $('btn-share-link').hidden = !navigator.share;
  const expiresAt = Date.now() + (Number(expiresIn) || 600000);
  const tick = () => {
    $('room-expiry').textContent = formatClock(expiresAt - Date.now());
    if (!S.connected) later(tick, 1000);
  };
  tick();
  show('hosting');
  announce(`Your code is ${formatCode(code)}`);
}

// ---------- WebRTC ----------

function resetPeer() {
  if (!S) return;
  try { S.dc && S.dc.close(); } catch { /* closed */ }
  try { S.pc && S.pc.close(); } catch { /* closed */ }
  S.dc = null;
  S.pc = null;
  S.pendingCandidates = [];
  S.sigChain = Promise.resolve();
  if (S.connectTimer) { clearTimeout(S.connectTimer); S.timers.delete(S.connectTimer); }
}

async function startPeer(isOfferer) {
  resetPeer();
  const s = S;
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  s.pc = pc;
  s.peerStarted = performance.now();
  pc.onicecandidate = (e) => {
    if (!e.candidate || S !== s) return;
    const k = candKind(e.candidate.candidate);
    if (k) s.diag.here.add(k);
    sendSignal({ candidate: e.candidate.toJSON() });
  };
  pc.oniceconnectionstatechange = () => { if (S === s) s.diag.ice = pc.iceConnectionState; };
  pc.onconnectionstatechange = () => onPcState(s, pc);
  s.connectTimer = later(() => { if (!s.connected) fail('noroute'); }, CONNECT_TIMEOUT_MS);
  if (isOfferer) {
    setupChannel(s, pc.createDataChannel('beam', { ordered: true }));
    try {
      await pc.setLocalDescription(await pc.createOffer());
      sendSignal({ description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
      s.diag.stage = 'sent offer';
    } catch {
      if (S === s) fail('noroute');
    }
  } else {
    pc.ondatachannel = (e) => setupChannel(s, e.channel);
  }
}

async function handleSignal(data) {
  const s = S;
  const pc = s && s.pc;
  if (!pc) return;
  if (data.description) {
    const { type, sdp } = data.description;
    if (typeof sdp !== 'string') return;
    // Host makes the offer, guest answers; anything else is out of turn.
    if (!((type === 'offer' && s.role === 'guest') || (type === 'answer' && s.role === 'host'))) return;
    await pc.setRemoteDescription({ type, sdp });
    s.diag.stage = type === 'offer' ? 'got offer' : 'got answer';
    if (type === 'offer') {
      await pc.setLocalDescription(await pc.createAnswer());
      sendSignal({ description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
    }
    const queued = s.pendingCandidates;
    s.pendingCandidates = [];
    for (const c of queued) await pc.addIceCandidate(c).catch(() => {});
  } else if (data.candidate) {
    const k = candKind(data.candidate);
    if (k) s.diag.there.add(k);
    if (pc.remoteDescription) await pc.addIceCandidate(data.candidate).catch(() => {});
    else s.pendingCandidates.push(data.candidate);
  }
}

function onPcState(s, pc) {
  if (S !== s || s.pc !== pc) return;
  const st = pc.connectionState;
  if (st === 'failed') {
    if (s.connected) fail('lost'); else fail('noroute');
  } else if (st === 'disconnected' && s.connected) {
    // Often a blip (Wi-Fi roaming); give it a few seconds to come back.
    later(() => { if (s.pc && s.pc.connectionState !== 'connected') fail('lost'); }, 8000);
  }
}

function setupChannel(s, dc) {
  s.dc = dc;
  dc.binaryType = 'arraybuffer';
  dc.bufferedAmountLowThreshold = LOW_WATER;
  dc.onopen = () => { if (S === s) onChannelOpen(s); };
  dc.onclose = () => { if (S === s && s.connected) fail('lost'); };
  dc.onmessage = (e) => { if (S === s) onData(s, e.data); };
  dc.onbufferedamountlow = () => wakeSender(s);
}

async function onChannelOpen(s) {
  s.connected = true;
  if (s.connectTimer) clearTimeout(s.connectTimer);
  closeSignal(s); // the matchmaker's job is done; from here it's just the two of you
  const max = s.pc.sctp && s.pc.sctp.maxMessageSize;
  s.chunk = max ? Math.max(16384, Math.min(max, 65536)) : 16384;
  s.tick = setInterval(() => wakeSender(s), 200);
  s.timers.add(s.tick);
  sendMsg(s, { t: 'hello', name: ME });

  const symbols = await safetySymbols(
    parseFingerprint(s.pc.localDescription && s.pc.localDescription.sdp),
    parseFingerprint(s.pc.remoteDescription && s.pc.remoteDescription.sdp),
  );
  if (S !== s) return;
  if (!symbols) { fail('mismatch'); return; }
  const box = $('sas');
  box.replaceChildren(...symbols.map(([emoji, word]) => {
    const fig = document.createElement('figure');
    const e = document.createElement('span');
    e.className = 'sas-emoji';
    e.setAttribute('aria-hidden', 'true');
    e.textContent = emoji;
    const cap = document.createElement('figcaption');
    cap.textContent = word;
    fig.append(e, cap);
    return fig;
  }));
  box.setAttribute('aria-label', `Safety symbols: ${symbols.map(([, w]) => w).join(', ')}`);
  show('verify');
  announce(`Connected. Check the symbols: ${symbols.map(([, w]) => w).join(', ')}`);
  detectRoute(s);
}

async function detectRoute(s) {
  try {
    const stats = await s.pc.getStats();
    let pair = null;
    stats.forEach((r) => {
      if (r.type === 'transport' && r.selectedCandidatePairId) pair = stats.get(r.selectedCandidatePairId);
    });
    if (!pair) stats.forEach((r) => { if (r.type === 'candidate-pair' && r.selected) pair = r; });
    if (!pair) return;
    const types = [stats.get(pair.localCandidateId), stats.get(pair.remoteCandidateId)].map((c) => c && c.candidateType);
    s.route = types.includes('srflx')
      ? 'Direct, peer to peer, routed via your network’s public address'
      : 'Direct, over your local network';
    renderPeer();
  } catch { /* stats are a nicety */ }
}

// ---------- the safety check ----------

function confirmSymbols(match) {
  if (!S || !S.connected) return;
  if (!match) {
    sendMsg(S, { t: 'mismatch' });
    fail('mismatch', true);
    return;
  }
  S.verifiedLocal = true;
  sendMsg(S, { t: 'verified' });
  for (const t of transfers.values()) if (t.session === S && t.status === 'offered') render(t);
  renderPeer();
  show('connected');
  announce(`Connected to ${S.peerName}. Choose files to send.`);
}

function renderPeer() {
  if (!S) return;
  for (const el of document.querySelectorAll('.peer-name')) el.textContent = S.peerName;
  $('peer-route').textContent = S.route || 'Direct, peer to peer';
  $('peer-verified').textContent = S.verifiedRemote
    ? 'They’ve checked the symbols too.'
    : 'Waiting for them to check the symbols…';
}

// ---------- data channel messages ----------

function sendMsg(s, obj) {
  try { if (s && s.dc && s.dc.readyState === 'open') s.dc.send(JSON.stringify(obj)); } catch { /* closing */ }
}

function onData(s, data) {
  if (typeof data === 'string') {
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m && typeof m === 'object') onControl(s, m);
  } else if (data instanceof ArrayBuffer) {
    onChunk(s, data);
  }
}

function onControl(s, m) {
  const t = typeof m.id === 'string' ? transfers.get(m.id) : null;
  const mine = t && t.session === s;
  switch (m.t) {
    case 'hello':
      s.peerName = cleanLabel(m.name);
      renderPeer();
      break;
    case 'verified':
      s.verifiedRemote = true;
      renderPeer();
      break;
    case 'mismatch':
      fail('mismatch-remote');
      break;
    case 'bye':
      fail('peer-left');
      break;
    case 'offer':
      incomingOffer(s, m);
      break;
    case 'answer':
      if (mine && t.dir === 'out' && t.status === 'waiting') {
        if (m.accept === true) { setStatus(t, 'queued'); s.sendQueue.push(t); pumpSend(s); } else setStatus(t, 'declined');
      }
      break;
    case 'ack':
      if (mine && t.dir === 'out' && m.i === t.fileIndex && Number.isSafeInteger(m.bytes)) {
        t.acked = Math.max(t.acked, m.bytes);
        wakeSender(s);
      }
      break;
    case 'saved':
      if (mine && t.dir === 'out') {
        t.peerSaved = true;
        if (t.status === 'finishing') setStatus(t, 'done');
      }
      break;
    case 'file':
      if (mine && t.dir === 'in') recvStartFile(s, t, m);
      break;
    case 'eof':
      if (mine && t.dir === 'in') recvEndFile(t, m);
      break;
    case 'cancel':
      if (mine && LIVE.has(t.status)) {
        setStatus(t, 'cancelled', m.reason === 'failed' ? 'Stopped: the other device hit a problem' : 'Cancelled by the other device');
        abortSink(t);
        wakeSender(s);
      }
      break;
    default:
  }
}

// ---------- transfers ----------
//
// status: offered (in) | waiting (out) | queued (out) | active | finishing (out)
//         | done | declined | cancelled | failed

const transfers = new Map();
const LIVE = new Set(['offered', 'waiting', 'queued', 'active', 'finishing']);

function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
}

function makeTransfer(s, dir, id, files, raw) {
  const t = {
    session: s, id, dir, files, raw, status: dir === 'in' ? 'offered' : 'waiting', note: '',
    total: files.reduce((n, f) => n + f.size, 0), done: 0, doneBefore: 0, acked: 0,
    fileIndex: -1, fileBytes: 0, fileWritten: 0, lastAck: 0,
    results: [], target: null, sink: null, chain: Promise.resolve(),
    samples: [], el: null, peerSaved: false,
  };
  transfers.set(id, t);
  render(t);
  return t;
}

function setStatus(t, status, note = '') {
  t.status = status;
  t.note = note;
  render(t);
  updateWakeLock();
}

function offerFiles(list) {
  const s = S;
  if (!s || !s.verifiedLocal) return;
  const raw = Array.from(list);
  if (!raw.length) return;
  if (raw.length > MAX_FILES_PER_OFFER) {
    announce(`That’s a lot of files. Send up to ${MAX_FILES_PER_OFFER} at a time, or zip them first.`);
    return;
  }
  const files = raw.map((f) => ({ name: f.name, size: f.size, type: f.type }));
  const t = makeTransfer(s, 'out', randomId(), files.map((f) => ({ ...f, name: sanitizeName(f.name) })), raw);
  sendMsg(s, { t: 'offer', id: t.id, files });
  announce(`Offered ${describe(t)} to ${s.peerName}`);
}

// One transfer at a time goes down the channel; the rest wait their turn.
async function pumpSend(s) {
  if (s.sending) return;
  while (s.sendQueue.length && !s.ended) {
    const t = s.sendQueue.shift();
    if (t.status !== 'queued') continue;
    s.sending = t;
    try {
      await sendTransfer(s, t);
    } catch (err) {
      if (t.status === 'active') {
        setStatus(t, 'failed', err && err.name === 'NotReadableError'
          ? 'Couldn’t read the file. Was it moved or deleted?'
          : 'Something went wrong while sending');
        sendMsg(s, { t: 'cancel', id: t.id, reason: 'failed' });
      }
    }
    s.sending = null;
  }
}

async function sendTransfer(s, t) {
  setStatus(t, 'active');
  t.startedAt = performance.now();
  for (let i = 0; i < t.raw.length; i++) {
    const file = t.raw[i];
    t.fileIndex = i;
    t.acked = 0;
    sendMsg(s, { t: 'file', id: t.id, i, size: file.size });
    let off = 0;
    while (off < file.size) {
      await until(s, () => t.status !== 'active'
        || (s.dc.bufferedAmount < HIGH_WATER && off - t.acked < WINDOW));
      if (t.status !== 'active') return;
      const buf = await file.slice(off, off + s.chunk).arrayBuffer();
      if (t.status !== 'active') return;
      s.dc.send(buf);
      off += buf.byteLength;
    }
    sendMsg(s, { t: 'eof', id: t.id, i });
    await until(s, () => t.status !== 'active' || t.acked >= file.size);
    if (t.status !== 'active') return;
    t.doneBefore += file.size;
    t.acked = 0;
  }
  if (t.peerSaved) setStatus(t, 'done'); else setStatus(t, 'finishing');
}

// Resolves when cond() is true (re-checked on every channel/ack event and on
// a 200 ms tick), or when the session ends.
function until(s, cond) {
  return new Promise((resolve) => {
    const check = (ended) => {
      if (ended || s.ended || cond()) { resolve(); return true; }
      return false;
    };
    if (!check(false)) s.waiters.push(check);
  });
}

function wakeSender(s) {
  if (s.waiters.length) s.waiters = s.waiters.filter((check) => !check(false));
}

// ----- receiving -----

function incomingOffer(s, m) {
  const files = validateOffer(m.files);
  if (!files || typeof m.id !== 'string' || !/^[0-9a-f]{16}$/.test(m.id) || transfers.has(m.id)) return;
  const t = makeTransfer(s, 'in', m.id, files, null);
  announce(`${s.peerName} wants to send you ${describe(t)}`);
}

async function acceptOffer(t) {
  if (t.status !== 'offered' || t.session !== S || !S.verifiedLocal) return;
  let target;
  try {
    target = await chooseTarget(t);
  } catch (err) {
    if (err && err.name === 'AbortError') return; // closed the picker: still on offer
    target = (await opfsReady) ? { kind: 'opfs' } : { kind: 'memory' };
  }
  if (t.status !== 'offered' || t.session !== S) return;
  if (target.kind === 'opfs' || target.kind === 'memory') {
    const free = await freeSpace();
    if (free !== null && free < t.total + SPACE_MARGIN) {
      t.note = `Not enough room in this browser: needs ${formatBytes(t.total)}, has about ${formatBytes(Math.max(0, free))}. Free up space, or receive it in Chrome or Edge on a computer, which can save straight to a folder.`;
      render(t);
      return;
    }
  }
  t.target = target;
  sendMsg(t.session, { t: 'answer', id: t.id, accept: true });
  setStatus(t, 'active');
  t.startedAt = performance.now();
}

function declineOffer(t) {
  if (t.status !== 'offered') return;
  sendMsg(t.session, { t: 'answer', id: t.id, accept: false });
  setStatus(t, 'declined');
}

// Where incoming files go. A real file or folder on disk if this browser lets
// a page ask for one (Chrome/Edge on computers): no size limit beyond the
// disk. Otherwise this site's private browser storage, then a Save button.
async function chooseTarget(t) {
  if (t.files.length === 1 && 'showSaveFilePicker' in window) {
    const handle = await window.showSaveFilePicker({ suggestedName: t.files[0].name, id: 'beam' });
    return { kind: 'picker', handle };
  }
  if (t.files.length > 1 && 'showDirectoryPicker' in window) {
    const dir = await window.showDirectoryPicker({ id: 'beam', mode: 'readwrite' });
    return { kind: 'dir', dir };
  }
  return (await opfsReady) ? { kind: 'opfs' } : { kind: 'memory' };
}

async function freeSpace() {
  try {
    const { quota, usage } = await navigator.storage.estimate();
    return Number.isFinite(quota) ? quota - (usage || 0) : null;
  } catch {
    return null;
  }
}

// Every receive step runs in order, after the previous write has finished.
function enqueue(t, fn) {
  t.chain = t.chain.then(() => (t.status === 'active' ? fn() : undefined)).catch((err) => recvFail(t, err));
}

function recvStartFile(s, t, m) {
  if (t.status !== 'active') return;
  const meta = t.files[m.i];
  if (m.i !== t.fileIndex + 1 || !meta || m.size !== meta.size) { recvFail(t, new Error('out of order')); return; }
  s.recv = t;
  t.fileIndex = m.i;
  t.fileBytes = 0;
  t.fileWritten = 0;
  t.lastAck = 0;
  enqueue(t, async () => { t.sink = await openSink(t, m.i); });
}

function onChunk(s, buf) {
  const t = s.recv;
  if (!t || t.status !== 'active') return; // e.g. slices still in flight after a cancel
  t.fileBytes += buf.byteLength;
  const i = t.fileIndex;
  if (t.fileBytes > t.files[i].size) { recvFail(t, new Error('more data than announced')); return; }
  const len = buf.byteLength; // read now: the write may hand buf to the storage worker
  enqueue(t, async () => {
    await t.sink.write(buf);
    t.fileWritten += len;
    t.done += len;
    if (t.fileWritten - t.lastAck >= ACK_EVERY) {
      t.lastAck = t.fileWritten;
      sendMsg(s, { t: 'ack', id: t.id, i, bytes: t.fileWritten });
    }
  });
}

function recvEndFile(t, m) {
  if (t.status !== 'active' || m.i !== t.fileIndex) return;
  const i = m.i;
  enqueue(t, async () => {
    if (t.fileWritten !== t.files[i].size) throw new Error('arrived incomplete');
    t.results[i] = await t.sink.close();
    t.sink = null;
    sendMsg(t.session, { t: 'ack', id: t.id, i, bytes: t.fileWritten });
    if (i === t.files.length - 1) {
      if (t.session.recv === t) t.session.recv = null;
      sendMsg(t.session, { t: 'saved', id: t.id });
      setStatus(t, 'done');
      announce(`Received ${describe(t)}`);
    } else {
      render(t);
    }
  });
}

function recvFail(t, err) {
  if (t.status !== 'active') return;
  const msg = String((err && err.message) || err);
  const full = /quota|space|full/i.test(msg) || (err && err.name === 'QuotaExceededError');
  setStatus(t, 'failed', full ? 'Ran out of storage space' : 'Couldn’t save the file on this device');
  sendMsg(t.session, { t: 'cancel', id: t.id, reason: 'failed' });
  abortSink(t);
}

function abortSink(t) {
  if (t.dir !== 'in') return;
  // Runs after any write already queued, so the abort never races a write.
  t.chain = t.chain.then(() => { const sink = t.sink; t.sink = null; return sink && sink.abort(); }).catch(() => {});
}

async function openSink(t, i) {
  const meta = t.files[i];
  if (t.target.kind === 'picker') return writableSink(await t.target.handle.createWritable());
  if (t.target.kind === 'dir') {
    const name = await freeNameIn(t.target.dir, meta.name);
    const fh = await t.target.dir.getFileHandle(name, { create: true });
    return writableSink(await fh.createWritable(), name);
  }
  if (t.target.kind === 'opfs') return opfsSink(`${t.id}-${i}`, meta);
  return memorySink(meta);
}

function writableSink(w, name) {
  return {
    write: (buf) => w.write(buf),
    close: async () => { await w.close(); return { saved: true, name }; },
    abort: () => w.abort().catch(() => {}),
  };
}

// Never overwrite something already in the folder they picked.
async function freeNameIn(dir, name) {
  for (let n = 1; n < 1000; n++) {
    const candidate = n === 1 ? name : numberedName(name, n);
    try {
      await dir.getFileHandle(candidate);
    } catch (err) {
      if (err && err.name === 'NotFoundError') return candidate;
    }
  }
  return numberedName(name, Date.now());
}

function memorySink(meta) {
  let parts = [];
  return {
    write: async (buf) => { parts.push(buf); },
    close: async () => ({ file: new File(parts, meta.name, { type: meta.type }) }),
    abort: async () => { parts = []; },
  };
}

// ----- private browser storage (OPFS), via the worker -----

const opfs = {
  worker: null, seq: 0, pending: new Map(),
  call(msg, transfer = []) {
    if (!this.worker) {
      this.worker = new Worker(new URL('./opfs-worker.js', import.meta.url));
      this.worker.onmessage = (e) => {
        const p = this.pending.get(e.data.id);
        if (!p) return;
        this.pending.delete(e.data.id);
        if (e.data.ok) p.resolve(); else p.reject(new Error(e.data.error));
      };
      this.worker.onerror = () => {
        for (const p of this.pending.values()) p.reject(new Error('storage worker failed'));
        this.pending.clear();
      };
    }
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ ...msg, id }, transfer);
    });
  },
};

async function opfsDir() {
  let dir = await navigator.storage.getDirectory();
  for (const part of OPFS_DIR) dir = await dir.getDirectoryHandle(part, { create: true });
  return dir;
}

async function opfsFile(stored) {
  return (await (await opfsDir()).getFileHandle(stored)).getFile();
}

async function opfsRemove(stored) {
  try {
    await (await opfsDir()).removeEntry(stored);
  } catch { /* already gone */ }
}

// Clears folders left by earlier visits. Each open Beam tab holds a lock
// named after its folder, so a folder whose lock nobody holds is abandoned.
// Without Web Locks we can't tell, so we leave other folders alone.
async function cleanOldFolders() {
  if (!navigator.locks) return;
  navigator.locks.request(`beam-tab-${TAB}`, () => new Promise(() => {})); // held until the tab closes
  const { held = [] } = await navigator.locks.query();
  const live = new Set(held.map((l) => l.name));
  const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(OPFS_ROOT, { create: true });
  const stale = [];
  for await (const name of root.keys()) if (name !== TAB && !live.has(`beam-tab-${name}`)) stale.push(name);
  for (const name of stale) await root.removeEntry(name, { recursive: true }).catch(() => {});
}

async function opfsSink(stored, meta) {
  await opfs.call({ op: 'open', dir: OPFS_DIR, name: stored });
  return {
    write: (buf) => opfs.call({ op: 'write', data: buf }, [buf]),
    close: async () => {
      await opfs.call({ op: 'close' });
      const f = await opfsFile(stored);
      return { file: new File([f], meta.name, { type: meta.type || f.type }), stored };
    },
    abort: async () => {
      await opfs.call({ op: 'abort' }).catch(() => {});
      await opfsRemove(stored);
    },
  };
}

// Can this browser write to private storage from a worker? (Not in some
// private-browsing modes.) Also clears out files left by an earlier visit:
// received files are only kept until you save them or leave the page.
const opfsReady = (async () => {
  if (!navigator.storage || !navigator.storage.getDirectory || typeof Worker === 'undefined') return false;
  try {
    await cleanOldFolders().catch(() => {});
    await opfs.call({ op: 'open', dir: OPFS_DIR, name: 'probe' });
    await opfs.call({ op: 'write', data: new Uint8Array([1]).buffer });
    await opfs.call({ op: 'close' });
    await opfsRemove('probe');
    return true;
  } catch {
    return false;
  }
})();

// ----- saving received files -----

function saveFile(result) {
  const url = URL.createObjectURL(result.file);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.file.name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  result.savedOnce = true;
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
}

async function shareFile(result) {
  try {
    await navigator.share({ files: [result.file] });
    result.savedOnce = true;
  } catch { /* they closed the share sheet */ }
}

function canShareFile(file) {
  try { return !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch { return false; }
}

// ---------- rendering transfers ----------

function describe(t) {
  return t.files.length === 1
    ? `“${t.files[0].name}” (${formatBytes(t.total)})`
    : `${t.files.length} files (${formatBytes(t.total)})`;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function button(label, cls, onClick) {
  const b = el('button', `btn btn-sm ${cls}`, label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

function progressOf(t) {
  if (t.dir === 'out') return t.doneBefore + (t.status === 'active' ? t.acked : 0);
  return t.done;
}

function statusLine(t) {
  const peer = t.session.peerName;
  const n = t.files.length;
  switch (t.status) {
    case 'offered': return `${peer} wants to send you this`;
    case 'waiting': return `Waiting for ${peer} to accept`;
    case 'queued': return 'Accepted. Starting shortly';
    case 'active': return `${t.dir === 'out' ? 'Sending' : 'Receiving'}${n > 1 ? ` file ${Math.max(1, t.fileIndex + 1)} of ${n}` : ''}`;
    case 'finishing': return 'Finishing up';
    case 'done':
      if (t.dir === 'out') return 'Delivered';
      return t.target && (t.target.kind === 'picker' || t.target.kind === 'dir')
        ? 'Received and saved where you chose'
        : 'Received. Save it before leaving this page';
    case 'declined': return t.dir === 'out' ? `${peer} declined` : 'Declined';
    case 'cancelled': return t.note || 'Cancelled';
    case 'failed': return t.note || 'Failed';
    default: return '';
  }
}

function render(t) {
  const list = $('xfers');
  if (!t.el) {
    t.el = el('li', 'xfer');
    t.el.dataset.dir = t.dir;
    const top = el('div', 'xfer-top');
    top.append(el('span', 'xfer-badge', t.dir === 'out' ? '↑ Sending' : '↓ Receiving'),
      el('span', 'xfer-summary', `${t.files.length === 1 ? '1 file' : `${t.files.length} files`} · ${formatBytes(t.total)}`));
    const files = el('ul', 'xfer-files');
    t.fileEls = t.files.map((f) => {
      const li = el('li');
      const name = el('span', 'xfer-name', f.name);
      name.title = f.name;
      li.append(name, el('span', 'xfer-size', formatBytes(f.size)), el('span', 'xfer-file-actions'));
      files.append(li);
      return li;
    });
    const bar = el('div', 'xfer-bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-label', `Progress for ${describe(t)}`);
    bar.append(el('div', 'xfer-bar-fill'));
    t.el.append(top, el('p', 'xfer-state'), files, bar, el('p', 'xfer-meta'), el('div', 'xfer-actions'));
    list.prepend(t.el);
    $('xfers-wrap').hidden = false;
  }
  const root = t.el;
  root.dataset.status = t.status;
  root.querySelector('.xfer-state').textContent = statusLine(t);

  const done = progressOf(t);
  const pct = t.status === 'done' ? 100 : t.total ? Math.min(100, (done / t.total) * 100) : 0;
  const bar = root.querySelector('.xfer-bar');
  bar.hidden = !(t.status === 'active' || t.status === 'finishing' || t.status === 'done');
  bar.setAttribute('aria-valuenow', String(Math.round(pct)));
  root.querySelector('.xfer-bar-fill').style.width = `${pct}%`;

  const meta = root.querySelector('.xfer-meta');
  if (t.status === 'active') {
    const speed = measure(t, done);
    const parts = [`${Math.floor(pct)}%`, `${formatBytes(done)} of ${formatBytes(t.total)}`];
    if (speed > 0) parts.push(formatSpeed(speed));
    const eta = speed > 0 ? formatEta((t.total - done) / speed) : null;
    if (eta) parts.push(eta);
    meta.textContent = parts.join(' · ');
  } else if (t.status === 'done' && t.startedAt) {
    const secs = (performance.now() - t.startedAt) / 1000;
    t.startedAt = null;
    meta.textContent = secs > 0.5 ? `${formatBytes(t.total)} in ${secs < 60 ? `${secs.toFixed(1)} s` : `${Math.round(secs / 60)} min`} · average ${formatSpeed(t.total / secs)}` : '';
  } else if (t.status === 'offered') {
    meta.textContent = t.note;
  } else if (t.status !== 'done') {
    meta.textContent = '';
  }

  // Per-file marks and save buttons.
  t.fileEls.forEach((li, i) => {
    const slot = li.querySelector('.xfer-file-actions');
    const r = t.results[i];
    const finished = (t.dir === 'in' && r) || (t.dir === 'out' && (t.status === 'done' || i < t.fileIndex
      || (t.status === 'finishing')));
    li.classList.toggle('is-done', !!finished);
    if (t.dir === 'in' && r && r.file && !slot.dataset.ready) {
      slot.dataset.ready = '1';
      slot.append(button('Save', 'btn-primary', () => saveFile(r)));
      if (canShareFile(r.file)) slot.append(button('Share…', 'btn-ghost', () => shareFile(r)));
    } else if (finished && !slot.dataset.ready) {
      slot.dataset.ready = '1';
      slot.append(el('span', 'xfer-check', '✓'));
    }
  });

  const actions = root.querySelector('.xfer-actions');
  actions.replaceChildren();
  if (t.session === S) {
    if (t.status === 'offered' && !t.session.verifiedLocal) {
      // Nothing comes in until you've checked who it's from.
      actions.append(el('span', 'beam-hint', 'Check the four symbols above first.'));
    } else if (t.status === 'offered') {
      actions.append(
        button(t.files.length > 1 ? 'Accept all' : 'Accept', 'btn-primary', () => acceptOffer(t)),
        button('Decline', 'btn-ghost', () => declineOffer(t)),
      );
    } else if (LIVE.has(t.status)) {
      actions.append(button('Cancel', 'btn-ghost', () => cancelTransfer(t)));
    }
  }
  if (t.status === 'done' && t.dir === 'in' && t.results.filter((r) => r && r.file).length > 1) {
    actions.append(button('Save all', 'btn-ghost', () => saveAll(t)));
  }
}

function cancelTransfer(t) {
  if (!LIVE.has(t.status)) return;
  sendMsg(t.session, { t: 'cancel', id: t.id });
  setStatus(t, 'cancelled', 'Cancelled');
  abortSink(t);
  wakeSender(t.session);
}

async function saveAll(t) {
  for (const r of t.results) {
    if (r && r.file) {
      saveFile(r);
      await new Promise((ok) => setTimeout(ok, 600)); // browsers drop rapid-fire downloads
    }
  }
}

// Speed over the last ~3 seconds.
function measure(t, done) {
  const now = performance.now();
  t.samples.push([now, done]);
  while (t.samples.length > 2 && now - t.samples[0][0] > 3000) t.samples.shift();
  const [t0, b0] = t.samples[0];
  return now - t0 > 400 ? ((done - b0) / (now - t0)) * 1000 : 0;
}

setInterval(() => {
  for (const t of transfers.values()) if (t.status === 'active') render(t);
}, 300);

// ---------- staying awake ----------

function busy() {
  for (const t of transfers.values()) if (t.status === 'active' || t.status === 'finishing') return true;
  return false;
}

async function updateWakeLock() {
  const isBusy = busy();
  $('keep-open').hidden = !isBusy;
  if (isBusy && !wakeLock && !wakePending && 'wakeLock' in navigator && document.visibilityState === 'visible') {
    wakePending = true;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch { /* not allowed right now */ }
    wakePending = false;
  } else if (!isBusy && wakeLock) {
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') updateWakeLock();
});

window.addEventListener('beforeunload', (e) => {
  const unsaved = [...transfers.values()].some((t) => t.dir === 'in' && t.status === 'done'
    && t.results.some((r) => r && r.file && !r.savedOnce));
  if (busy() || unsaved) { e.preventDefault(); e.returnValue = ''; }
});

// ---------- wiring ----------

function filesFromDrop(dt) {
  const out = [];
  let skipped = 0;
  const items = dt.items ? Array.from(dt.items) : [];
  if (items.length && items[0].webkitGetAsEntry) {
    items.forEach((item) => {
      const entry = item.kind === 'file' && item.webkitGetAsEntry();
      if (entry && entry.isDirectory) { skipped++; return; }
      const f = item.getAsFile();
      if (f) out.push(f);
    });
  } else {
    out.push(...Array.from(dt.files || []));
  }
  if (skipped) announce('Folders can’t be sent as they are. Zip the folder first, or open it and choose the files.');
  return out;
}

function init() {
  $('btn-host').addEventListener('click', startHost);
  $('join-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = parseCode($('join-code').value);
    if (!code) {
      $('join-hint').textContent = 'That should be six digits, like 482 913.';
      $('join-code').focus();
      return;
    }
    $('join-hint').textContent = '';
    startJoin(code);
  });
  for (const id of ['btn-cancel-host', 'btn-cancel-connecting']) {
    $(id).addEventListener('click', () => { endSession(true); show('start'); announce('Stopped.'); });
  }
  $('btn-copy-link').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(S.link);
      $('btn-copy-link').textContent = 'Copied';
      setTimeout(() => { $('btn-copy-link').textContent = 'Copy link'; }, 2000);
    } catch { /* clipboard blocked: the link is on screen to copy by hand */ }
  });
  $('btn-share-link').addEventListener('click', () => {
    navigator.share({ title: 'Join me on Beam', url: S.link }).catch(() => {});
  });
  $('btn-sas-match').addEventListener('click', () => confirmSymbols(true));
  $('btn-sas-mismatch').addEventListener('click', () => confirmSymbols(false));
  $('btn-disconnect').addEventListener('click', () => {
    endSession(true);
    show('start');
    announce('Disconnected.');
  });
  $('btn-restart').addEventListener('click', () => show('start'));

  const input = $('file-input');
  $('btn-pick').addEventListener('click', () => input.click());
  input.addEventListener('change', () => { offerFiles(input.files); input.value = ''; });
  const zone = $('drop-zone');
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('is-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('is-over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('is-over');
    offerFiles(filesFromDrop(e.dataTransfer));
  });

  $('me-name').textContent = ME;
  $('year').textContent = String(new Date().getFullYear()); // the CSP allows no inline scripts

  if (!SIGNAL_URL) { show('setup'); return; }
  if (!window.RTCPeerConnection) { showError('unsupported'); return; }
  if (!crypto.subtle) { showError('insecure'); return; }
  show('start');

  // Arrived from a scanned QR code or a shared link: join straight away.
  const m = location.hash.match(/^#join=(\d{6})$/);
  if (m) {
    history.replaceState(null, '', location.pathname + location.search);
    $('join-code').value = formatCode(m[1]);
    startJoin(m[1]);
  }
}

init();
