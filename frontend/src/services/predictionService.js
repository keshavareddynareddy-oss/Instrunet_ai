import { INSTRUMENTS } from "../utils/constants.js";
import { clamp } from "../utils/formatters.js";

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

export function genPredictions(seedStr) {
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

export async function decodeAudio(file) {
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

export function estimateFrequency(audioBuffer) {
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

export function computeWaveformPeaks(audioBuffer, points = 260) {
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

export function computeSpectrogram(audioBuffer, frames = 140, bands = 56) {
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

  for (let bi = 0; bi < bands; bi++) {
    for (let t = 0; t < frames; t++) {
      const v = mags[bi][t] / globalMax;
      mags[bi][t] = Math.pow(v, 0.35);
    }
  }

  return { mags, bands, frames };
}

export function toCsv(rows) {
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

