import { useEffect, useRef } from "react";

export default function AnimatedWaveform() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    let animationId;
    let time = 0;

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };

    const draw = () => {
      // Clear canvas
      ctx.fillStyle = "rgba(5, 6, 19, 0.1)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const centerY = canvas.height / 2;
      const width = canvas.width;
      const height = canvas.height;

      // Draw multiple waveforms with different colors and frequencies
      const waveforms = [
        { color: "rgba(34, 211, 238, 0.3)", frequency: 0.005, amplitude: 30, phase: time * 0.02 },
        { color: "rgba(167, 139, 250, 0.25)", frequency: 0.007, amplitude: 25, phase: time * 0.015 + Math.PI / 2 },
        { color: "rgba(251, 113, 133, 0.2)", frequency: 0.003, amplitude: 20, phase: time * 0.01 + Math.PI },
      ];

      waveforms.forEach((wave) => {
        ctx.strokeStyle = wave.color;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();

        for (let x = 0; x < width; x += 2) {
          const y = centerY + Math.sin(x * wave.frequency + wave.phase) * wave.amplitude;
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        ctx.stroke();
      });

      // Draw vertical bars (spectrogram-like effect)
      const barWidth = 8;
      const barSpacing = 2;
      const numBars = Math.floor(width / (barWidth + barSpacing));

      for (let i = 0; i < numBars; i++) {
        const x = i * (barWidth + barSpacing);
        const baseHeight =
          (Math.sin(time * 0.01 + i * 0.1) + Math.cos(time * 0.008 + i * 0.15)) * (height / 4);
        const barHeight = Math.abs(baseHeight);

        const hue = (time * 0.1 + i * (360 / numBars)) % 360;
        ctx.fillStyle = `hsla(${hue}, 70%, 50%, ${0.15 + Math.random() * 0.15})`;
        ctx.fillRect(x, centerY - barHeight / 2, barWidth, barHeight);
      }

      time++;
      animationId = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    draw();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: "100%",
        height: "80px",
        borderRadius: "12px",
        background: "rgba(5, 6, 19, 0.5)",
        border: "1px solid rgba(34, 211, 238, 0.1)",
      }}
    />
  );
}
