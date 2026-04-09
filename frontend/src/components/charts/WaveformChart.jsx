import { useEffect, useRef } from "react";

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
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
}

export default function WaveformChart({ peaks }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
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
  }, [peaks]);

  return (
    <div className="canvasWrap">
      <canvas className="viz" ref={ref} />
    </div>
  );
}

