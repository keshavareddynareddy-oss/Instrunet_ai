import { useEffect, useRef } from "react";

export default function AnimatedParticles() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    let animationId;

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };

    // Particle class
    class Particle {
      constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.vx = (Math.random() - 0.5) * 0.5;
        this.vy = (Math.random() - 0.5) * 0.5;
        this.radius = Math.random() * 2 + 1;
        this.color = [
          "rgba(34, 211, 238, 0.3)",
          "rgba(167, 139, 250, 0.3)",
          "rgba(251, 113, 133, 0.3)",
        ][Math.floor(Math.random() * 3)];
        this.lifespan = 0;
        this.maxLifespan = Math.random() * 300 + 200;
      }

      update() {
        this.x += this.vx;
        this.y += this.vy;
        this.lifespan++;

        // Bounce off edges
        if (this.x < 0 || this.x > canvas.width) this.vx *= -1;
        if (this.y < 0 || this.y > canvas.height) this.vy *= -1;

        this.x = Math.max(0, Math.min(canvas.width, this.x));
        this.y = Math.max(0, Math.min(canvas.height, this.y));
      }

      draw() {
        const alpha = 1 - this.lifespan / this.maxLifespan;
        ctx.fillStyle = this.color.replace("0.3", `${0.3 * alpha}`);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      isDead() {
        return this.lifespan > this.maxLifespan;
      }
    }

    const particles = [];

    const draw = () => {
      // Clear with fade effect
      ctx.fillStyle = "rgba(5, 6, 19, 0.1)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Create new particles
      if (particles.length < 50) {
        particles.push(new Particle());
      }

      // Update and draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        particles[i].draw();

        if (particles[i].isDead()) {
          particles.splice(i, 1);
        }
      }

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
        position: "absolute",
        inset: 0,
        borderRadius: "14px",
        pointerEvents: "none",
    }}
    />
  );
}
