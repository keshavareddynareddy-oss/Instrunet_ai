import { apiPostForm } from "./api.js";

export async function analyzeTimelineBackend(file, { threshold01 = 0.3, windowSize = 1.0, hopSize = 0.5 } = {}) {
  const fd = new FormData();
  fd.append("file", file, file.name);
  const t = Number.isFinite(threshold01) ? threshold01 : 0.3;
  const ws = Number.isFinite(windowSize) ? windowSize : 1.0;
  const hs = Number.isFinite(hopSize) ? hopSize : 0.5;
  return apiPostForm(
    `/analyze/timeline?threshold=${encodeURIComponent(String(t))}&window_size=${encodeURIComponent(String(ws))}&hop_size=${encodeURIComponent(
      String(hs),
    )}`,
    fd,
  );
}

