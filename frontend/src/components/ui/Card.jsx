import { useState, useEffect } from "react";

export default function Card({ className = "", children, delay = 0 }) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <div 
      className={`chartCard ${className}`.trim()}
      style={{
        opacity: isVisible ? 1 : 0,
        animation: isVisible ? `slide-in-up 0.5s ease-out backwards` : "none",
      }}
    >
      {children}
    </div>
  );
}

