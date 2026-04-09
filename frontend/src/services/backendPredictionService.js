import { apiPostForm } from "./api.js";
import { INSTRUMENTS } from "../utils/constants.js";

function toPredictions(instruments, confidences) {
  const out = [];
  const ins = instruments || [];
  const conf = confidences || [];
  for (let i = 0; i < ins.length; i++) {
    out.push({ name: ins[i], confidence: (conf[i] ?? 0) * 100 });
  }
  out.sort((a, b) => b.confidence - a.confidence);
  const known = new Set(out.map((x) => x.name));
  for (const name of INSTRUMENTS) {
    if (!known.has(name)) out.push({ name, confidence: 0 });
  }
  out.sort((a, b) => b.confidence - a.confidence);
  return out;
}

export function normalizeBackendResult(r) {
  const predictions = toPredictions(r?.instruments, r?.confidences);
  const top =
    predictions[0] ??
    (r?.top_instrument
      ? { name: r.top_instrument, confidence: (r.top_confidence ?? 0) * 100 }
      : null);

  return {
    timestamp: r?.timestamp || new Date().toISOString(),
    file: r?.filename || r?.file || "-",
    top,
    predictions,
    processingTime: r?.processing_time,
    threshold01: r?.threshold,
    source: "backend",
    status: r?.status || "success",
    error: r?.error,
  };
}

export async function predictFileBackend(file, threshold01) {
  const fd = new FormData();
  fd.append("file", file, file.name);
  const t = Number.isFinite(threshold01) ? threshold01 : 0.5;
  return apiPostForm(`/predict/file?threshold=${encodeURIComponent(String(t))}`, fd);
}

export async function predictMultiBackend(files, threshold01) {
  const fd = new FormData();
  for (const f of files || []) fd.append("files", f, f.name);
  const t = Number.isFinite(threshold01) ? threshold01 : 0.5;
  return apiPostForm(`/predict/multi?threshold=${encodeURIComponent(String(t))}`, fd);
}
