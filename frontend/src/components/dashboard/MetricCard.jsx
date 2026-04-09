import { useState } from "react";

export default function MetricCard({ label, value, sub }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      className="miniCard"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        boxShadow: isHovered ? "0 12px 30px rgba(34, 211, 238, 0.15)" : "none",
      }}
    >
      <div className="label">{label}</div>
      <div className="value" style={{ 
        transition: "transform 0.3s ease-out",
        transform: isHovered ? "scale(1.05)" : "scale(1)",
      }}>
        {value}
      </div>
      <div className="sub">{sub}</div>
    </div>
  );
}

