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

export default function LineChart({ points, color = "rgba(249,115,22,0.85)", label = "" }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = setupCanvas(canvas);
    if (!ctx || !points?.length) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(5,6,17,0.20)";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    const pad = 14;
    const gw = w - pad * 2;
    const gh = h - pad * 2;
    const min = Math.min(...points);
    const max = Math.max(...points);

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const x = pad + (i / (points.length - 1)) * gw;
      const t = (points[i] - min) / (max - min || 1);
      const y = pad + (1 - t) * gh;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    if (label) {
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.font = "11px system-ui";
      ctx.fillText(label, pad + 6, pad + 14);
    }
  }, [points, color, label]);

  return (
    <div className="canvasWrap">
      <canvas className="viz" ref={ref} />
    </div>
  );
}

