import { useEffect, useRef } from "react";
import { clamp } from "../../utils/formatters.js";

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
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

function clearCanvas(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(5,6,17,0.20)";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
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

export default function SpectrogramChart({ spec }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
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
  }, [spec]);

  return (
    <div className="canvasWrap">
      <canvas className="viz" ref={ref} />
    </div>
  );
}

