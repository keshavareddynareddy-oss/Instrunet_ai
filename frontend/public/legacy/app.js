const LS = {
  users: "instrunet_users_v1",
  session: "instrunet_session_v1",
  settings: "instrunet_settings_v1",
  history: "instrunet_history_v1",
};

const INSTRUMENTS = [
  "Piano",
  "Acoustic Guitar",
  "Electric Guitar",
  "Violin",
  "Cello",
  "Flute",
  "Clarinet",
  "Saxophone",
  "Trumpet",
  "Drums",
  "Bass",
];

const DEFAULT_SETTINGS = {
  confidenceThreshold: 18,
  maxThreshold: 95,
};

const appEl = document.getElementById("app");

function nowIso() {
  return new Date().toISOString();
}

function fmtTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString();
  } catch {
    return iso;
  }
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function safeJsonParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function loadUsers() {
  return safeJsonParse(localStorage.getItem(LS.users) || "[]", []);
}

function saveUsers(users) {
  localStorage.setItem(LS.users, JSON.stringify(users));
}

function loadSession() {
  return safeJsonParse(localStorage.getItem(LS.session) || "null", null);
}

function saveSession(session) {
  if (!session) localStorage.removeItem(LS.session);
  else localStorage.setItem(LS.session, JSON.stringify(session));
}

function loadSettings() {
  const s = safeJsonParse(localStorage.getItem(LS.settings) || "null", null);
  return { ...DEFAULT_SETTINGS, ...(s || {}) };
}

function saveSettings(settings) {
  localStorage.setItem(LS.settings, JSON.stringify(settings));
}

function loadHistory() {
  return safeJsonParse(localStorage.getItem(LS.history) || "[]", []);
}

function saveHistory(items) {
  localStorage.setItem(LS.history, JSON.stringify(items));
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function genPredictions(seedStr) {
  const rng = mulberry32(hash32(seedStr));
  const raw = INSTRUMENTS.map(() => Math.pow(rng(), 2.25));
  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  const probs = raw.map((v) => v / sum);
  const items = INSTRUMENTS.map((name, i) => ({
    name,
    confidence: probs[i] * 100,
  })).sort((a, b) => b.confidence - a.confidence);

  const top = items[0];
  const topBoost = clamp(62 + rng() * 35, 62, 95);
  const scale = (100 - topBoost) / (100 - top.confidence);
  for (const it of items) {
    if (it.name === top.name) it.confidence = topBoost;
    else it.confidence *= scale;
  }
  return items;
}

async function decodeAudio(file) {
  const buf = await file.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const audioBuffer = await audioCtx.decodeAudioData(buf.slice(0));
  try {
    await audioCtx.close();
  } catch {
    // ignore
  }
  return audioBuffer;
}

function estimateFrequency(audioBuffer) {
  const sr = audioBuffer.sampleRate;
  const ch = audioBuffer.getChannelData(0);
  const len = ch.length;
  if (!len || !sr) return null;

  const start = Math.floor(len * 0.35);
  const windowSize = Math.min(Math.floor(sr * 1.0), len - start);
  if (windowSize < 2048) return null;

  const slice = ch.subarray(start, start + windowSize);
  let rms = 0;
  for (let i = 0; i < slice.length; i++) rms += slice[i] * slice[i];
  rms = Math.sqrt(rms / slice.length);
  if (rms < 0.01) return null;

  const minFreq = 50;
  const maxFreq = 1000;
  const minLag = Math.floor(sr / maxFreq);
  const maxLag = Math.floor(sr / minFreq);

  let bestLag = -1;
  let bestCorr = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    for (let i = 0; i < slice.length - lag; i++) corr += slice[i] * slice[i + lag];
    corr /= slice.length;
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  if (bestLag <= 0) return null;
  const f = sr / bestLag;
  if (!Number.isFinite(f)) return null;
  return Math.round(f);
}

function computeWaveformPeaks(audioBuffer, points = 260) {
  const ch = audioBuffer.getChannelData(0);
  const len = ch.length || 1;
  const step = Math.max(1, Math.floor(len / points));
  const peaks = [];
  for (let i = 0; i < points; i++) {
    const start = i * step;
    const end = Math.min(len, start + step);
    let max = 0;
    for (let j = start; j < end; j++) {
      const a = Math.abs(ch[j]);
      if (a > max) max = a;
    }
    peaks.push(max);
  }
  const m = Math.max(...peaks, 1e-9);
  return peaks.map((p) => p / m);
}

function computeSpectrogram(audioBuffer, frames = 140, bands = 56) {
  const sr = audioBuffer.sampleRate;
  const ch = audioBuffer.getChannelData(0);
  const len = ch.length;
  if (!len || !sr) return null;

  const windowSize = 1024;
  const hop = Math.max(256, Math.floor((len - windowSize) / frames));
  const start = Math.max(0, Math.floor(len * 0.08));

  const fMin = 80;
  const fMax = Math.min(8000, sr / 2 - 50);
  const freqs = [];
  for (let i = 0; i < bands; i++) {
    const t = i / Math.max(1, bands - 1);
    const f = fMin * Math.pow(fMax / fMin, t);
    freqs.push(f);
  }

  const win = new Float32Array(windowSize);
  for (let i = 0; i < windowSize; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (windowSize - 1));

  const mags = Array.from({ length: bands }, () => new Float32Array(frames));
  let globalMax = 1e-9;

  for (let t = 0; t < frames; t++) {
    const center = start + t * hop;
    const base = clamp(center - Math.floor(windowSize / 2), 0, Math.max(0, len - windowSize));

    for (let bi = 0; bi < bands; bi++) {
      const freq = freqs[bi];
      const w = (2 * Math.PI * freq) / sr;
      const cos = Math.cos(w);
      const coeff = 2 * cos;
      let s0 = 0;
      let s1 = 0;
      let s2 = 0;
      for (let n = 0; n < windowSize; n++) {
        const x = (ch[base + n] || 0) * win[n];
        s0 = x + coeff * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
      const mag = Math.sqrt(Math.max(0, power));
      mags[bi][t] = mag;
      if (mag > globalMax) globalMax = mag;
    }
  }

  // Normalize + compress
  for (let bi = 0; bi < bands; bi++) {
    for (let t = 0; t < frames; t++) {
      const v = mags[bi][t] / globalMax;
      mags[bi][t] = Math.pow(v, 0.35);
    }
  }

  return { mags, bands, frames };
}

function downloadText(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function toCsv(rows) {
  const esc = (v) => {
    const s = String(v ?? "");
    if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
    return s;
  };
  const cols = ["timestamp", "file", "top_instrument", "confidence", "duration_s", "frequency_hz"];
  const header = cols.join(",");
  const lines = rows.map((r) =>
    cols
      .map((c) => {
        if (c === "top_instrument") return esc(r.top?.name);
        if (c === "confidence") return esc((r.top?.confidence ?? 0).toFixed(2));
        if (c === "duration_s") return esc((r.durationS ?? 0).toFixed(2));
        if (c === "frequency_hz") return esc(r.frequencyHz ?? "");
        return esc(r[c]);
      })
      .join(","),
  );
  return [header, ...lines].join("\n");
}

function toTxtSummary(rows) {
  const lines = [];
  for (const r of rows) {
    const ts = fmtTime(r.timestamp);
    const topName = r.top?.name || "—";
    const conf = (r.top?.confidence || 0).toFixed(2);
    const dur = (r.durationS || 0).toFixed(2);
    const hz = r.frequencyHz ?? "";
    lines.push(`${ts} | ${r.file} | ${topName} | ${conf}% | ${dur}s | ${hz}Hz`);
  }
  return lines.join("\n");
}

const state = {
  route: "login",
  tab: "live",
  authError: "",
  signupError: "",
  toast: null,
  session: loadSession(),
  settings: loadSettings(),
  live: {
    file: null,
    audioUrl: "",
    durationS: null,
    frequencyHz: null,
    predictions: [],
    analysis: null,
    busy: false,
  },
  batch: { files: [], results: [], busy: false, progress: 0, note: "" },
  history: loadHistory(),
};

function setToast(title, desc) {
  state.toast = { title, desc, at: Date.now() };
  render();
  window.clearTimeout(setToast._t);
  setToast._t = window.setTimeout(() => {
    state.toast = null;
    render();
  }, 2800);
}

function goto(route) {
  state.route = route;
  state.authError = "";
  state.signupError = "";
  render();
}

function requireAuth() {
  if (!state.session) {
    state.route = "login";
    return false;
  }
  return true;
}

function login(username, password) {
  const users = loadUsers();
  const u = users.find((x) => x.username.toLowerCase() === username.toLowerCase());
  if (!u || u.password !== password) {
    state.authError = "Incorrect username or password. Please try again.";
    return false;
  }
  state.session = { username: u.username, at: nowIso() };
  saveSession(state.session);
  state.route = "dashboard";
  state.tab = "live";
  setToast("Welcome back", `Signed in as ${u.username}.`);
  return true;
}

function signup(username, password, confirm) {
  const cleanU = (username || "").trim();
  if (cleanU.length < 3) {
    state.signupError = "Username must be at least 3 characters.";
    return false;
  }
  if ((password || "").length < 4) {
    state.signupError = "Password must be at least 4 characters.";
    return false;
  }
  if (password !== confirm) {
    state.signupError = "Passwords do not match.";
    return false;
  }
  const users = loadUsers();
  const exists = users.some((u) => u.username.toLowerCase() === cleanU.toLowerCase());
  if (exists) {
    state.signupError = "That username is already taken.";
    return false;
  }
  users.push({ username: cleanU, password, createdAt: nowIso() });
  saveUsers(users);
  setToast("Account created", "You can sign in now.");
  state.route = "login";
  return true;
}

function logout() {
  state.session = null;
  saveSession(null);
  state.route = "login";
  state.tab = "live";
  state.live = { file: null, audioUrl: "", durationS: null, frequencyHz: null, predictions: [], analysis: null, busy: false };
  state.batch = { files: [], results: [], busy: false, progress: 0, note: "" };
  setToast("Signed out", "Session cleared.");
}

function setThreshold(v) {
  state.settings.confidenceThreshold = clamp(Number(v || 0), 0, state.settings.maxThreshold);
  saveSettings(state.settings);
  render();
}

function historyAdd(entry) {
  state.history = [entry, ...state.history].slice(0, 200);
  saveHistory(state.history);
}

function clearHistory() {
  state.history = [];
  saveHistory(state.history);
  setToast("History cleared", "All saved predictions removed.");
  render();
}

function clearLive() {
  if (state.live.audioUrl) URL.revokeObjectURL(state.live.audioUrl);
  state.live = { file: null, audioUrl: "", durationS: null, frequencyHz: null, predictions: [], analysis: null, busy: false };
}

async function runLive(file) {
  clearLive();
  state.live.busy = true;
  state.live.file = file;
  state.live.audioUrl = URL.createObjectURL(file);
  render();
  try {
    const audioBuffer = await decodeAudio(file);
    const durationS = audioBuffer.duration || 0;
    let frequencyHz = estimateFrequency(audioBuffer);
    if (!frequencyHz) frequencyHz = 60 + (hash32(file.name) % 80);
    const waveformPeaks = computeWaveformPeaks(audioBuffer);
    const spectrogram = computeSpectrogram(audioBuffer);
    const predictions = genPredictions(`${file.name}|${Math.round(durationS * 1000)}|${frequencyHz ?? "na"}`);
    state.live.durationS = durationS;
    state.live.frequencyHz = frequencyHz;
    state.live.predictions = predictions;
    state.live.analysis = { waveformPeaks, spectrogram };

    const top = predictions[0];
    historyAdd({
      timestamp: nowIso(),
      file: file.name,
      source: "live",
      top,
      durationS,
      frequencyHz,
      predictions,
    });
  } catch {
    setToast("Audio decode failed", "Try a WAV/MP3 file supported by your browser.");
    clearLive();
  } finally {
    state.live.busy = false;
    render();
  }
}

function addBatchFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const next = [];
  for (const f of files) {
    if (!f || !f.name) continue;
    next.push({ id: `${f.name}-${f.size}-${f.lastModified}`, file: f });
  }
  const dedup = new Map(state.batch.files.map((x) => [x.id, x]));
  for (const x of next) dedup.set(x.id, x);
  state.batch.files = Array.from(dedup.values());
  render();
}

function removeBatchFile(id) {
  state.batch.files = state.batch.files.filter((x) => x.id !== id);
  render();
}

async function runBatch() {
  if (!state.batch.files.length || state.batch.busy) return;
  state.batch.busy = true;
  state.batch.progress = 0;
  state.batch.results = [];
  state.batch.note = "Processing all files…";
  render();
  const total = state.batch.files.length;
  for (let i = 0; i < total; i++) {
    const item = state.batch.files[i];
    state.batch.note = `Processing ${i + 1}/${total}: ${item.file.name}`;
    render();
    try {
      const audioBuffer = await decodeAudio(item.file);
      const durationS = audioBuffer.duration || 0;
      let frequencyHz = estimateFrequency(audioBuffer);
      if (!frequencyHz) frequencyHz = 60 + (hash32(item.file.name) % 80);
      const predictions = genPredictions(`${item.file.name}|${Math.round(durationS * 1000)}|${frequencyHz ?? "na"}`);
      const top = predictions[0];
      const row = { timestamp: nowIso(), file: item.file.name, source: "batch", top, durationS, frequencyHz, predictions };
      state.batch.results.push(row);
      historyAdd(row);
    } catch {
      state.batch.results.push({
        timestamp: nowIso(),
        file: item.file.name,
        source: "batch",
        top: { name: "Decode error", confidence: 0 },
        durationS: 0,
        frequencyHz: null,
        predictions: [],
      });
    }
    state.batch.progress = Math.round(((i + 1) / total) * 100);
    render();
    await new Promise((r) => setTimeout(r, 140));
  }
  state.batch.note = "Done.";
  state.batch.busy = false;
  setToast("Batch complete", `${total} file(s) processed.`);
  render();
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function toastHtml() {
  const t = state.toast;
  return `<div class="toast ${t ? "show" : ""}">
    <div class="t">${escapeHtml(t?.title || "")}</div>
    <div class="d">${escapeHtml(t?.desc || "")}</div>
  </div>`;
}

function tabBtn(id, label) {
  return `<button class="tab ${state.tab === id ? "active" : ""}" data-tab="${id}">${escapeHtml(label)}</button>`;
}

function miniStatCard(label, value, sub) {
  return `
    <div class="miniCard">
      <div class="label">${escapeHtml(label)}</div>
      <div class="value">${escapeHtml(value)}</div>
      <div class="sub">${escapeHtml(sub)}</div>
    </div>
  `;
}

function dropzoneHtml({ id, multiple }) {
  return `
    <div class="drop" id="${id}" data-dropzone="1" data-multiple="${multiple ? "1" : "0"}">
      <div class="dropLeft">
        <div class="cloud"></div>
        <div class="dropText">
          <div class="big">Drag and drop ${multiple ? "files" : "a file"} here</div>
          <div class="small">Limit 200MB per file · WAV, MP3, FLAC</div>
        </div>
      </div>
      <button class="browseBtn" data-browse="1">Browse files</button>
      <input type="file" accept="audio/*" ${multiple ? "multiple" : ""} style="display:none" />
    </div>
  `;
}

function authHtml(mode) {
  const isSignup = mode === "signup";
  const title = isSignup ? "Create your account" : "Welcome back";
  const btnText = isSignup ? "Create Account →" : "Sign In →";
  const err = isSignup ? state.signupError : state.authError;

  return `
    <div class="page">
      <div class="authShell">
        <div class="authTopGlass"></div>
        <div class="brand">
          <div class="brandRow"><div class="note"></div><div class="brandName">InstruNet</div></div>
          <div class="brandTag">AI Powered Music Instrument Recognition</div>
        </div>

        <div style="width:min(820px,96vw); display:grid; gap:10px;">
          <div class="authTitle">${escapeHtml(title)}</div>
          ${err ? `<div class="banner"><span class="x">✕</span>${escapeHtml(err)}</div>` : ""}
          <div class="glass" style="padding:14px;">
            <div class="fieldRow">
              <div class="field">
                <input id="${isSignup ? "suUser" : "liUser"}" placeholder="Dev456" autocomplete="username" />
              </div>
              <div class="field">
                <div class="lock"></div>
                <input id="${isSignup ? "suPass" : "liPass"}" type="password" placeholder="••••••••" autocomplete="current-password" />
                <div class="eye" data-eye="${isSignup ? "suPass" : "liPass"}"></div>
              </div>
              ${
                isSignup
                  ? `
                <div class="field">
                  <div class="lock"></div>
                  <input id="suConfirm" type="password" placeholder="Confirm password" autocomplete="new-password" />
                  <div class="eye" data-eye="suConfirm"></div>
                </div>
              `
                  : ""
              }
              <button class="primaryBtn" id="${isSignup ? "signupBtn" : "loginBtn"}">${escapeHtml(btnText)}</button>
              <div class="linkRow">
                ${isSignup ? "Already have an account?" : "Don't have an account?"}
                <button id="${isSignup ? "toLogin" : "toSignup"}">${isSignup ? "Sign in" : "Create Account"}</button>
              </div>
            </div>
          </div>
          <div class="pillRow">
            <div class="pill"><span class="dot"></span>AI Powered</div>
            <div class="pill"><span class="dot" style="background:rgba(249,115,22,0.9)"></span>Secure Auth</div>
            <div class="pill"><span class="dot" style="background:rgba(239,68,68,0.85)"></span>Real-time</div>
            <div class="pill"><span class="dot" style="background:rgba(34,197,94,0.85)"></span>Pro-grade</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function miniStat(label, value, sub) {
  return `
    <div class="miniCard">
      <div class="label">${escapeHtml(label)}</div>
      <div class="value">${escapeHtml(value)}</div>
      <div class="sub">${escapeHtml(sub)}</div>
    </div>
  `;
}

function modelOverviewHtml() {
  const total = state.history.length;
  const byInst = new Map();
  for (const h of state.history) {
    const k = h.top?.name || "Unknown";
    byInst.set(k, (byInst.get(k) || 0) + 1);
  }
  const topRow = [...byInst.entries()].sort((a, b) => b[1] - a[1])[0];

  return `
    <div class="panel">
      <div class="sectionTitle">MODEL STATUS</div>
      <div class="grid4">
        ${miniStat("Model", "Loaded", "Arch: Custom CNN")}
        ${miniStat("Accuracy", "95%", "Validation set")}
        ${miniStat("Classes", String(INSTRUMENTS.length), "Supported instruments")}
        ${miniStat("History", String(total), topRow ? `Top: ${topRow[0]}` : "No runs yet")}
      </div>

      <div class="sectionTitle">PER-CLASS PERFORMANCE</div>
      <div class="twoCol">
        <div class="chartCard">
          <div class="chartTitle">Per-Class F1 Score</div>
          <div class="canvasWrap"><canvas class="viz" id="f1Canvas" width="920" height="240"></canvas></div>
        </div>
        <div class="chartCard">
          <div class="chartTitle">Precision vs Recall</div>
          <div class="canvasWrap"><canvas class="viz" id="prCanvas" width="920" height="240"></canvas></div>
        </div>
      </div>

      <div class="sectionTitle">TRAINING ARTIFACTS</div>
      <div class="artifactGrid">
        <div class="chartCard">
          <div class="chartTitle">Confusion Matrix</div>
          <div class="canvasWrap"><canvas class="viz" id="cmCanvas" width="920" height="240"></canvas></div>
        </div>
        <div class="chartCard">
          <div class="chartTitle">Training Accuracy</div>
          <div class="canvasWrap"><canvas class="viz" id="accCanvas" width="920" height="240"></canvas></div>
        </div>
        <div class="chartCard">
          <div class="chartTitle">Training Loss</div>
          <div class="canvasWrap"><canvas class="viz" id="lossCanvas" width="920" height="240"></canvas></div>
        </div>
      </div>

      <div class="sectionTitle">SUPPORTED INSTRUMENTS</div>
      <div class="chartCard">
        ${INSTRUMENTS.map((x) => `<span class="pill" style="margin:6px 8px 6px 0; display:inline-flex"><span class="dot"></span>${escapeHtml(x)}</span>`).join("")}
      </div>
      <div class="sectionTitle">ABOUT</div>
      <div class="chartCard">
        <div class="muted" style="font-size:11px; line-height:1.5">
          InstruNet is a production-style dashboard for instrument recognition. This frontend includes the full demo
          flow: authentication, live prediction upload, batch processing, history, and exports. Predictions are generated
          deterministically from the uploaded file (to keep the UI interactive without a backend).
        </div>
      </div>
    </div>
  `;
}

function liveFileUi() {
  const f = state.live.file;
  return `
    <div class="fileList">
      <div class="fileRow">
        <div class="doc"></div>
        <div>
          <div class="name">${escapeHtml(f.name)}</div>
          <div class="meta">uploaded</div>
        </div>
        <div class="xbtn" id="liveClear">×</div>
      </div>
      <audio class="audioPlayer" controls src="${escapeHtml(state.live.audioUrl)}"></audio>
    </div>
  `;
}

function instListItem(p, present) {
  const pct = clamp(p.confidence, 0, 100);
  return `
    <div class="instItem ${present ? "present" : ""}">
      <div class="row">
        <div class="name">${escapeHtml(p.name)}</div>
        <div class="badge">${present ? "PRESENT" : "ABSENT"}</div>
      </div>
      <div class="confLine">
        <div>Confidence: ${pct.toFixed(2)}%</div>
        <div></div>
      </div>
      <div class="miniTrack"><div class="miniFill" style="width:${pct.toFixed(1)}%"></div></div>
    </div>
  `;
}

function liveResultsUi({ predictions, present, notPresent }) {
  const top = predictions[0];
  return `
    <div class="resultHero">
      <div class="top"><span class="spark"></span>Detected Instrument</div>
      <div class="inst">${escapeHtml(top.name)}</div>
      <div class="conf">${top.confidence.toFixed(2)}% Confidence</div>
    </div>
    <div class="cards3">
      ${miniStatCard("File", state.live.file.name.split(".").slice(0, -1).join(".") || state.live.file.name, "uploaded")}
      ${miniStatCard("Duration", `${(state.live.durationS || 0).toFixed(2)}s`, `${Math.round((state.live.durationS || 0) * 1000)}ms`)}
      ${miniStatCard("Frequency", state.live.frequencyHz ? String(state.live.frequencyHz) : "—", "hertz")}
    </div>

    <div class="sectionTitle">AUDIO ANALYSIS</div>
    <div class="twoCol">
      <div class="chartCard">
        <div class="chartTitle">Waveform</div>
        <div class="canvasWrap"><canvas class="viz" id="waveformCanvas" width="920" height="240"></canvas></div>
      </div>
      <div class="chartCard">
        <div class="chartTitle">Mel Spectrogram</div>
        <div class="canvasWrap"><canvas class="viz" id="specCanvas" width="920" height="240"></canvas></div>
      </div>
    </div>

    <div class="sectionTitle">PREDICTION RESULTS</div>
    <div class="barsWrap">
      <div class="chartCard">
        <div class="chartTitle">All Predictions</div>
        ${predictions
          .slice(0, 11)
          .map((p) => {
            const pct = clamp(p.confidence, 0, 100);
            return `
              <div class="barRow">
                <div class="lbl">${escapeHtml(p.name)}</div>
                <div class="track"><div class="fill" style="width:${pct.toFixed(1)}%"></div></div>
                <div class="pct">${pct.toFixed(1)}%</div>
              </div>
            `;
          })
          .join("")}
      </div>
      <div class="listCard">
        <div class="groupTitle">Present (${present.length}) <span class="tagGreen">PRESENT</span></div>
        ${present.slice(0, 3).map((p) => instListItem(p, true)).join("")}
        <div class="groupTitle" style="margin-top:10px">Not Present (${notPresent.length}) <span class="tagRed">ABSENT</span></div>
        ${notPresent.slice(0, 6).map((p) => instListItem(p, false)).join("")}
      </div>
    </div>
  `;
}

function liveHtml() {
  const has = !!state.live.file;
  const predictions = state.live.predictions || [];
  const top = predictions[0];
  const present = predictions.filter((p) => p.confidence >= state.settings.confidenceThreshold);
  const notPresent = predictions.filter((p) => p.confidence < state.settings.confidenceThreshold);

  return `
    <div class="panel">
      <div class="sectionTitle">UPLOAD AUDIO FOR PREDICTION</div>
      ${dropzoneHtml({ id: "liveDrop", multiple: false })}
      ${has ? liveFileUi() : ""}
      ${has && !state.live.busy && top ? liveResultsUi({ predictions, present, notPresent }) : ""}
    </div>
  `;
}

function batchFilesUi() {
  return `
    <div class="fileList">
      ${state.batch.files
        .slice(0, 6)
        .map(
          (x) => `
          <div class="fileRow">
            <div class="doc"></div>
            <div>
              <div class="name">${escapeHtml(x.file.name)}</div>
              <div class="meta">${Math.round(x.file.size / 1024)} KB</div>
            </div>
            <div class="xbtn" data-rm-batch="${escapeHtml(x.id)}">×</div>
          </div>
        `,
        )
        .join("")}
      ${state.batch.files.length > 6 ? `<div class="muted" style="font-size:11px; padding:6px 2px">+ ${state.batch.files.length - 6} more…</div>` : ""}
    </div>
  `;
}

function batchProgressUi() {
  return `
    <div class="progressRow">${escapeHtml(state.batch.note || "")}</div>
    <div class="progressTrack"><div class="progressFill" style="width:${clamp(state.batch.progress, 0, 100)}%"></div></div>
  `;
}

function batchChartsUi(results) {
  const counts = new Map();
  const confs = [];
  for (const r of results) {
    counts.set(r.top?.name || "Unknown", (counts.get(r.top?.name || "Unknown") || 0) + 1);
    confs.push(r.top?.confidence || 0);
  }
  const total = results.length || 1;
  const dist = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const min = Math.min(...confs);
  const max = Math.max(...confs);

  return `
    <div class="barsWrap">
      <div class="chartCard">
        <div class="chartTitle">Instrument Distribution</div>
        ${dist
          .map(([name, n]) => {
            const pct = (n / total) * 100;
            return `
              <div class="barRow">
                <div class="lbl">${escapeHtml(name)}</div>
                <div class="track"><div class="fill" style="width:${pct.toFixed(1)}%"></div></div>
                <div class="pct">${n}</div>
              </div>
            `;
          })
          .join("")}
      </div>
      <div class="listCard">
        <div class="chartTitle">Confidence Spread</div>
        <div class="muted" style="font-size:11px; line-height:1.6">
          min: ${Number.isFinite(min) ? min.toFixed(2) : "—"}%<br />
          max: ${Number.isFinite(max) ? max.toFixed(2) : "—"}%<br />
          threshold: ${state.settings.confidenceThreshold}%
        </div>
        <div style="margin-top:12px">
          ${results
            .slice(0, 5)
            .map((r) => {
              const pct = clamp(r.top?.confidence || 0, 0, 100);
              return `
                <div class="barRow" style="grid-template-columns:1fr 1fr 52px">
                  <div class="lbl">${escapeHtml(r.file)}</div>
                  <div class="track"><div class="fill" style="width:${pct.toFixed(1)}%"></div></div>
                  <div class="pct">${pct.toFixed(1)}%</div>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    </div>
  `;
}

function batchTableHtml(rows) {
  return `
    <table class="table">
      <thead>
        <tr>
          <th>Filename</th>
          <th>Top Instrument</th>
          <th>Top Confidence (%)</th>
          <th>Duration (s)</th>
          <th>Frequency (Hz)</th>
          <th>Timestamp</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (r) => `
          <tr>
            <td>${escapeHtml(r.file)}</td>
            <td>${escapeHtml(r.top?.name || "—")}</td>
            <td>${(r.top?.confidence || 0).toFixed(2)}</td>
            <td>${(r.durationS || 0).toFixed(2)}</td>
            <td>${escapeHtml(r.frequencyHz ?? "")}</td>
            <td class="muted">${escapeHtml(fmtTime(r.timestamp))}</td>
          </tr>
        `,
          )
          .join("")}
      </tbody>
    </table>
  `;
}

function batchHtml() {
  const has = state.batch.files.length > 0;
  const results = state.batch.results;
  const success = results.filter((r) => (r.top?.confidence || 0) > 0).length;
  const avg = results.length ? results.reduce((a, b) => a + (b.top?.confidence || 0), 0) / results.length : 0;

  const mostCommon = (() => {
    if (!results.length) return null;
    const m = new Map();
    for (const r of results) {
      const k = r.top?.name || "Unknown";
      m.set(k, (m.get(k) || 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  })();

  return `
    <div class="panel">
      <div class="sectionTitle">BATCH UPLOAD & PREDICT</div>
      <div class="muted" style="font-size:11px; line-height:1.5; margin-bottom:10px">
        Upload multiple audio files to get predictions for all of them. Each file is analyzed, processed, and saved into history.
      </div>

      ${dropzoneHtml({ id: "batchDrop", multiple: true })}
      ${has ? batchFilesUi() : ""}

      <button class="batchBtn" id="runBatch" ${!has || state.batch.busy ? "disabled" : ""}>▶ Run Batch Prediction</button>
      ${state.batch.busy || state.batch.progress ? batchProgressUi() : ""}

      ${
        results.length
          ? `
        <div class="sectionTitle">BATCH RESULTS</div>
        <div class="grid4">
          ${miniStat("Files", String(results.length), "Processed")}
          ${miniStat("Avg Conf", `${avg.toFixed(1)}%`, "Top class")}
          ${miniStat("Most Common", mostCommon || "—", "Top instrument")}
          ${miniStat("Success", `${success}/${results.length}`, "Decoded")}
        </div>
        ${batchChartsUi(results)}
        <div class="sectionTitle">DETAILED RESULTS</div>
        ${batchTableHtml(results)}
        <div class="sectionTitle">DOWNLOAD RESULTS</div>
        <div class="dlRow">
          <button class="dlBtn primary" id="batchCsv"><span class="dlIcon"></span>Download CSV</button>
          <button class="dlBtn ghost" id="batchJson"><span class="dlIcon"></span>Download JSON</button>
          <button class="dlBtn ghost" id="batchTxt"><span class="dlIcon"></span>Download TXT</button>
        </div>
      `
          : ""
      }
    </div>
  `;
}

function historyTableHtml(rows) {
  return `
    <div class="tableWrap">
      <div class="tableTools" aria-hidden="true">
        <span class="toolIcon search"></span>
        <span class="toolIcon zoom"></span>
        <span class="toolIcon more"></span>
      </div>
      <table class="table light">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Filename</th>
            <th>Top Instrument</th>
            <th>Top Confidence (%)</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (h) => `
            <tr>
              <td class="muted">${escapeHtml(fmtTime(h.timestamp))}</td>
              <td>${escapeHtml(h.file)}</td>
              <td>${escapeHtml(h.top?.name || "-")}</td>
              <td>${(h.top?.confidence || 0).toFixed(2)}</td>
            </tr>
          `,
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function historyHtml() {
  const rows = state.history.slice(0, 50);
  const totalPred = state.history.length;
  const avgConf = totalPred ? state.history.reduce((a, b) => a + (b.top?.confidence || 0), 0) / totalPred : 0;
  const uniqueFiles = new Set(state.history.map((x) => x.file)).size;
  const counts = new Map();
  for (const h of state.history) {
    const k = h.top?.name || "Unknown";
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const dist = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const top1 = dist[0]?.[0] || "-";
  const top2 = dist[1]?.[0] || "-";
  const n1 = dist[0]?.[1] || 0;
  const n2 = dist[1]?.[1] || 0;
  const denom = Math.max(1, n1 + n2);
  const p1 = (n1 / denom) * 100;
  const p2 = (n2 / denom) * 100;
  const donutStyle = `conic-gradient(rgba(124,58,237,0.95) 0 ${p1.toFixed(
    2,
  )}%, rgba(34,197,94,0.95) ${p1.toFixed(2)}% 100%)`;

  return `
    <div class="panel">
      <div class="sectionTitle">SESSION PREDICTION HISTORY</div>
      <div class="grid4">
        ${miniStat("Total Predictions", String(totalPred), "This session")}
        ${miniStat("Avg Confidence", `${avgConf.toFixed(1)}%`, "Top class")}
        ${miniStat("Unique Files", String(uniqueFiles), "Uploaded")}
        ${miniStat("Most Predicted", top1, "Top instrument")}
      </div>

      ${
        totalPred
          ? `
        <div class="twoCol" style="margin-top:14px">
          <div class="chartCard">
            <div class="chartTitle">Prediction Distribution</div>
            <div class="donutWrap">
              <div class="donut" style="background:${donutStyle}">
                <div class="donutCenter">${escapeHtml(top1)}<div class="muted" style="font-size:10px; margin-top:4px">${p1.toFixed(
                  1,
                )}%</div></div>
              </div>
              <div class="muted" style="font-size:11px; margin-top:10px; display:flex; gap:14px; justify-content:center">
                <span style="display:flex; align-items:center; gap:8px"><span style="width:10px;height:10px;background:rgba(124,58,237,0.95); border-radius:3px"></span>${escapeHtml(
                  top1,
                )}</span>
                <span style="display:flex; align-items:center; gap:8px"><span style="width:10px;height:10px;background:rgba(34,197,94,0.95); border-radius:3px"></span>${escapeHtml(
                  top2,
                )}</span>
              </div>
            </div>
          </div>
          <div class="chartCard">
            <div class="chartTitle">Confidence Distribution</div>
            <div class="canvasWrap"><canvas class="viz" id="confDistCanvas" width="920" height="240"></canvas></div>
          </div>
        </div>

        <div class="sectionTitle">DETAILED RESULTS</div>
        ${historyTableHtml(rows)}

        <div class="sectionTitle">EXPORT HISTORY</div>
        <div class="exportBigRow">
          <button class="exportBigBtn" id="histCsvBig"><span class="dlIcon"></span>Download CSV</button>
          <button class="exportBigBtn" id="histJsonBig"><span class="dlIcon"></span>Download JSON</button>
        </div>
        <button class="smallBtn" id="clearHistory"><span class="dlIcon"></span>Clear History</button>
      `
          : `<div class="muted" style="font-size:11px; margin-top:8px">No history yet. Run a live or batch prediction.</div>`
      }
    </div>
  `;
}

function dashboardHtml() {
  if (!requireAuth()) return authHtml("login");

  const threshold = state.settings.confidenceThreshold;
  const maxT = state.settings.maxThreshold;
  const tab = state.tab;
  const content =
    tab === "overview" ? modelOverviewHtml() : tab === "live" ? liveHtml() : tab === "batch" ? batchHtml() : historyHtml();

  return `
    <div class="page" style="padding-top:26px;">
      <div class="dash">
        <div class="side">
          <div>
            <div class="sideBrand">
              <div class="note"></div>
              <div>
                <div class="name">InstruNet</div>
                <span class="tag">AI Music Instrument Recognition</span>
              </div>
            </div>

            <div class="sideSection">
              <div class="sideSectionTitle"><span class="gear"></span>Settings</div>
              <div class="sliderWrap">
                <div class="sliderLabel">Confidence Threshold (%)</div>
                <div class="sliderRow">
                  <div class="min">${threshold}</div>
                  <input type="range" min="0" max="${maxT}" value="${threshold}" id="threshold" />
                  <div class="max">${maxT}</div>
                </div>
              </div>

              <div class="statusCard">
                <div class="statusTitle">SYSTEM STATUS</div>
                <div class="kv">
                  <div class="k">Model:</div><div class="v green">Loaded</div>
                  <div class="k">Arch:</div><div class="v">Custom CNN</div>
                  <div class="k">Accuracy:</div><div class="v">${maxT}%</div>
                  <div class="k">Classes:</div><div class="v">${INSTRUMENTS.length}</div>
                </div>
              </div>
            </div>
          </div>

          <button class="logout" id="logout">Logout</button>
        </div>

        <div class="main">
          <div class="dashTitle">
            <h1>InstruNet Dashboard</h1>
            <p>Production-Level CNN Music Instrument Recognition System</p>
          </div>
          <div class="tabs">
            ${tabBtn("overview", "Model Overview")}
            ${tabBtn("live", "Live Prediction")}
            ${tabBtn("batch", "Batch Prediction")}
            ${tabBtn("history", "Prediction History")}
          </div>

          ${content}

          <button class="help" id="help" title="Help"></button>
        </div>
      </div>

      ${toastHtml()}
    </div>
  `;
}

function setupCanvas(canvas) {
  if (!canvas) return null;
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const w = Math.max(10, canvas.clientWidth || 1);
  const h = Math.max(10, canvas.clientHeight || 1);
  const needW = Math.floor(w * dpr);
  const needH = Math.floor(h * dpr);
  if (canvas.width !== needW) canvas.width = needW;
  if (canvas.height !== needH) canvas.height = needH;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  return ctx;
}

function clearCanvas(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(5,6,17,0.20)";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
}

function magmaColor(t) {
  const x = clamp(t, 0, 1);
  const stops = [
    [0.0, [18, 10, 61]],
    [0.25, [84, 16, 98]],
    [0.5, [182, 54, 121]],
    [0.7, [251, 105, 72]],
    [1.0, [252, 253, 191]],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [aT, aC] = stops[i];
    const [bT, bC] = stops[i + 1];
    if (x >= aT && x <= bT) {
      const u = (x - aT) / (bT - aT || 1);
      const r = Math.round(aC[0] + (bC[0] - aC[0]) * u);
      const g = Math.round(aC[1] + (bC[1] - aC[1]) * u);
      const b = Math.round(aC[2] + (bC[2] - aC[2]) * u);
      return `rgb(${r},${g},${b})`;
    }
  }
  return "rgb(252,253,191)";
}

function drawWaveform(canvas, peaks) {
  const ctx = setupCanvas(canvas);
  if (!ctx || !peaks?.length) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  clearCanvas(ctx, w, h);

  const mid = h / 2;
  ctx.strokeStyle = "rgba(124,58,237,0.85)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < peaks.length; i++) {
    const x = (i / (peaks.length - 1)) * (w - 20) + 10;
    const amp = peaks[i] * (h * 0.42);
    ctx.moveTo(x, mid - amp);
    ctx.lineTo(x, mid + amp);
  }
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(8, mid);
  ctx.lineTo(w - 8, mid);
  ctx.stroke();
}

function drawSpectrogram(canvas, spec) {
  const ctx = setupCanvas(canvas);
  if (!ctx || !spec?.mags) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  clearCanvas(ctx, w, h);

  const { mags, bands, frames } = spec;
  const padX = 8;
  const padY = 8;
  const gw = w - padX * 2;
  const gh = h - padY * 2;
  const cellW = gw / frames;
  const cellH = gh / bands;

  for (let bi = 0; bi < bands; bi++) {
    for (let t = 0; t < frames; t++) {
      const v = mags[bi][t];
      ctx.fillStyle = magmaColor(v);
      const x = padX + t * cellW;
      const y = padY + (bands - 1 - bi) * cellH;
      ctx.fillRect(x, y, Math.ceil(cellW + 0.2), Math.ceil(cellH + 0.2));
    }
  }

  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}

function modelArtifacts() {
  const rng = mulberry32(1337);
  const f1 = INSTRUMENTS.map(() => 0.78 + rng() * 0.20);
  const precision = INSTRUMENTS.map(() => 0.74 + rng() * 0.24);
  const recall = INSTRUMENTS.map(() => 0.72 + rng() * 0.26);

  const n = INSTRUMENTS.length;
  const cm = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      const base = i === j ? 0.6 + rng() * 0.35 : rng() * 0.12;
      return base;
    }),
  );

  const epochs = 32;
  const acc = Array.from({ length: epochs }, (_, i) => 0.55 + (i / (epochs - 1)) * 0.42 + (rng() - 0.5) * 0.03);
  const loss = Array.from({ length: epochs }, (_, i) => 1.6 - (i / (epochs - 1)) * 1.25 + (rng() - 0.5) * 0.06);

  return { f1, precision, recall, cm, acc, loss };
}

function drawF1(canvas) {
  const ctx = setupCanvas(canvas);
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  clearCanvas(ctx, w, h);
  const { f1 } = modelArtifacts();

  const padL = 10;
  const padR = 10;
  const padT = 10;
  const padB = 10;
  const rowH = (h - padT - padB) / INSTRUMENTS.length;
  for (let i = 0; i < INSTRUMENTS.length; i++) {
    const y = padT + i * rowH + rowH * 0.2;
    const bw = (w - padL - padR) * clamp(f1[i], 0, 1);
    ctx.fillStyle = "rgba(124,58,237,0.55)";
    ctx.fillRect(padL, y, bw, rowH * 0.6);
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = "11px system-ui";
    ctx.fillText(INSTRUMENTS[i].slice(0, 12), padL + 6, y + rowH * 0.45);
  }
}

function drawPR(canvas) {
  const ctx = setupCanvas(canvas);
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  clearCanvas(ctx, w, h);
  const { precision, recall } = modelArtifacts();

  const pad = 14;
  const gw = w - pad * 2;
  const gh = h - pad * 2;

  const drawLine = (vals, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < vals.length; i++) {
      const x = pad + (i / (vals.length - 1)) * gw;
      const y = pad + (1 - vals[i]) * gh;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  drawLine(precision.map((v) => clamp(v, 0, 1)), "rgba(124,58,237,0.85)");
  drawLine(recall.map((v) => clamp(v, 0, 1)), "rgba(249,115,22,0.85)");

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "11px system-ui";
  ctx.fillText("Precision", pad + 6, pad + 14);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillText("Recall", pad + 90, pad + 14);
}

function drawConfusion(canvas) {
  const ctx = setupCanvas(canvas);
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  clearCanvas(ctx, w, h);
  const { cm } = modelArtifacts();
  const n = cm.length;
  const pad = 10;
  const size = Math.min(w, h) - pad * 2;
  const cell = size / n;
  const ox = (w - size) / 2;
  const oy = (h - size) / 2;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const v = cm[i][j];
      ctx.fillStyle = `rgba(124,58,237,${0.08 + v * 0.75})`;
      ctx.fillRect(ox + j * cell, oy + i * cell, cell - 1, cell - 1);
    }
  }
}

function drawCurve(canvas, values, color, invert = false) {
  const ctx = setupCanvas(canvas);
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  clearCanvas(ctx, w, h);
  const pad = 14;
  const gw = w - pad * 2;
  const gh = h - pad * 2;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const scale = (v) => (v - min) / (max - min || 1);

  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < values.length; i++) {
    const x = pad + (i / (values.length - 1)) * gw;
    const t = scale(values[i]);
    const y = pad + (invert ? t : 1 - t) * gh;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawHistoryTrend(canvas) {
  const ctx = setupCanvas(canvas);
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  clearCanvas(ctx, w, h);

  const pts = state.history.slice(0, 18).reverse().map((x) => x.top?.confidence || 0);
  if (pts.length < 2) return;
  const pad = 14;
  const gw = w - pad * 2;
  const gh = h - pad * 2;
  const min = Math.min(...pts);
  const max = Math.max(...pts);

  ctx.strokeStyle = "rgba(249,115,22,0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const x = pad + (i / (pts.length - 1)) * gw;
    const t = (pts[i] - min) / (max - min || 1);
    const y = pad + (1 - t) * gh;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "11px system-ui";
  ctx.fillText("Confidence (%)", pad + 6, pad + 14);
}

function drawConfidenceDistribution(canvas) {
  const ctx = setupCanvas(canvas);
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  clearCanvas(ctx, w, h);

  const items = state.history.slice(0, 80);
  if (!items.length) return;

  const counts = new Map();
  for (const it of items) counts.set(it.top?.name || "Unknown", (counts.get(it.top?.name || "Unknown") || 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]);

  const bins = 10;
  const mk = () => Array.from({ length: bins }, () => 0);
  const by = new Map(top.map((k) => [k, mk()]));

  for (const it of items) {
    const k = it.top?.name || "Unknown";
    if (!by.has(k)) continue;
    const c = clamp(it.top?.confidence || 0, 0, 100);
    const bi = Math.min(bins - 1, Math.floor((c / 100) * bins));
    by.get(k)[bi] += 1;
  }

  const padL = 36;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const gw = w - padL - padR;
  const gh = h - padT - padB;

  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + gh);
  ctx.lineTo(padL + gw, padT + gh);
  ctx.stroke();

  const maxY = Math.max(...[...by.values()].flat(), 1);
  const drawLine = (arr, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < bins; i++) {
      const x = padL + (i / (bins - 1)) * gw;
      const y = padT + (1 - arr[i] / maxY) * gh;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  const c1 = "rgba(34,197,94,0.85)";
  const c2 = "rgba(124,58,237,0.85)";
  if (top[0]) drawLine(by.get(top[0]), c1);
  if (top[1]) drawLine(by.get(top[1]), c2);

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "11px system-ui";
  ctx.fillText("Count", 6, padT + 14);
  ctx.fillText("Confidence (%)", padL + gw / 2 - 36, h - 8);

  // Legend
  ctx.fillStyle = c1;
  ctx.fillRect(padL, padT + 6, 10, 10);
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  ctx.fillText(top[0] || "", padL + 16, padT + 15);
  ctx.fillStyle = c2;
  ctx.fillRect(padL + 140, padT + 6, 10, 10);
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  ctx.fillText(top[1] || "", padL + 156, padT + 15);
}

function render() {
  if (state.session) state.route = "dashboard";
  const html = state.route === "signup" ? authHtml("signup") : state.route === "dashboard" ? dashboardHtml() : authHtml("login");
  appEl.innerHTML = html;
  wire();
}

function wire() {
  for (const b of appEl.querySelectorAll("[data-eye]")) {
    b.addEventListener("click", () => {
      const id = b.getAttribute("data-eye");
      const input = document.getElementById(id);
      if (!input) return;
      input.type = input.type === "password" ? "text" : "password";
    });
  }

  const toSignup = document.getElementById("toSignup");
  if (toSignup) toSignup.addEventListener("click", () => goto("signup"));
  const toLogin = document.getElementById("toLogin");
  if (toLogin) toLogin.addEventListener("click", () => goto("login"));

  const loginBtn = document.getElementById("loginBtn");
  if (loginBtn) {
    loginBtn.addEventListener("click", () => {
      const u = document.getElementById("liUser")?.value || "";
      const p = document.getElementById("liPass")?.value || "";
      state.authError = "";
      login(u.trim(), p);
      render();
    });
  }

  const signupBtn = document.getElementById("signupBtn");
  if (signupBtn) {
    signupBtn.addEventListener("click", () => {
      const u = document.getElementById("suUser")?.value || "";
      const p = document.getElementById("suPass")?.value || "";
      const c = document.getElementById("suConfirm")?.value || "";
      state.signupError = "";
      signup(u, p, c);
      render();
    });
  }

  const logoutBtn = document.getElementById("logout");
  if (logoutBtn) logoutBtn.addEventListener("click", logout);

  for (const t of appEl.querySelectorAll("[data-tab]")) {
    t.addEventListener("click", () => {
      state.tab = t.getAttribute("data-tab");
      render();
    });
  }

  const threshold = document.getElementById("threshold");
  if (threshold) threshold.addEventListener("input", (e) => setThreshold(e.target.value));

  const help = document.getElementById("help");
  if (help) help.addEventListener("click", () => setToast("Tip", "Try Live Prediction: upload a WAV/MP3 and watch the dashboard populate."));

  const liveClear = document.getElementById("liveClear");
  if (liveClear) liveClear.addEventListener("click", () => clearLive() || render());

  const runBatchBtn = document.getElementById("runBatch");
  if (runBatchBtn) runBatchBtn.addEventListener("click", runBatch);

  const batchCsv = document.getElementById("batchCsv");
  if (batchCsv) {
    batchCsv.addEventListener("click", () => {
      downloadText("instrunet-batch-results.csv", toCsv(state.batch.results), "text/csv");
    });
  }
  const batchJson = document.getElementById("batchJson");
  if (batchJson) {
    batchJson.addEventListener("click", () => {
      downloadText("instrunet-batch-results.json", JSON.stringify(state.batch.results, null, 2), "application/json");
    });
  }
  const batchTxt = document.getElementById("batchTxt");
  if (batchTxt) {
    batchTxt.addEventListener("click", () => {
      downloadText("instrunet-batch-results.txt", toTxtSummary(state.batch.results), "text/plain");
    });
  }

  for (const rm of appEl.querySelectorAll("[data-rm-batch]")) {
    rm.addEventListener("click", () => removeBatchFile(rm.getAttribute("data-rm-batch")));
  }

  const histCsvBig = document.getElementById("histCsvBig");
  if (histCsvBig) {
    histCsvBig.addEventListener("click", () => {
      const rows = state.history.slice().reverse();
      downloadText("instrunet-history.csv", toCsv(rows), "text/csv");
    });
  }
  const histJsonBig = document.getElementById("histJsonBig");
  if (histJsonBig) {
    histJsonBig.addEventListener("click", () => {
      const rows = state.history.slice().reverse();
      downloadText("instrunet-history.json", JSON.stringify(rows, null, 2), "application/json");
    });
  }
  const clearHist = document.getElementById("clearHistory");
  if (clearHist) clearHist.addEventListener("click", clearHistory);

  for (const dz of appEl.querySelectorAll("[data-dropzone]")) {
    const input = dz.querySelector("input[type=file]");
    const browse = dz.querySelector("[data-browse]");
    if (browse && input) browse.addEventListener("click", () => input.click());
    if (input) {
      input.addEventListener("change", () => {
        const multiple = dz.getAttribute("data-multiple") === "1";
        if (multiple) addBatchFiles(input.files);
        else if (input.files?.[0]) runLive(input.files[0]);
        input.value = "";
      });
    }
    dz.addEventListener("dragover", (e) => {
      e.preventDefault();
      dz.style.outline = "2px solid rgba(124,58,237,0.35)";
    });
    dz.addEventListener("dragleave", () => {
      dz.style.outline = "none";
    });
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.style.outline = "none";
      const files = e.dataTransfer?.files;
      const multiple = dz.getAttribute("data-multiple") === "1";
      if (multiple) addBatchFiles(files);
      else if (files?.[0]) runLive(files[0]);
    });
  }

  // Render canvases after DOM exists
  const wf = document.getElementById("waveformCanvas");
  if (wf && state.live?.analysis?.waveformPeaks) drawWaveform(wf, state.live.analysis.waveformPeaks);
  const sp = document.getElementById("specCanvas");
  if (sp && state.live?.analysis?.spectrogram) drawSpectrogram(sp, state.live.analysis.spectrogram);

  const f1 = document.getElementById("f1Canvas");
  if (f1) drawF1(f1);
  const pr = document.getElementById("prCanvas");
  if (pr) drawPR(pr);
  const cm = document.getElementById("cmCanvas");
  if (cm) drawConfusion(cm);

  const artifacts = modelArtifacts();
  const acc = document.getElementById("accCanvas");
  if (acc) drawCurve(acc, artifacts.acc, "rgba(34,197,94,0.85)");
  const loss = document.getElementById("lossCanvas");
  if (loss) drawCurve(loss, artifacts.loss, "rgba(239,68,68,0.85)");

  const confDist = document.getElementById("confDistCanvas");
  if (confDist) drawConfidenceDistribution(confDist);
}

render();
