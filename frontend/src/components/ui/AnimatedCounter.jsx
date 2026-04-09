import { useState, useEffect } from "react";

export default function AnimatedCounter({ value, duration = 800, suffix = "" }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let start = 0;
    const increment = value / (duration / 16); // 60fps
    let current = 0;

    const animate = () => {
      current += increment;
      if (current < value) {
        setDisplayValue(Math.floor(current));
        setTimeout(animate, 16);
      } else {
        setDisplayValue(value);
      }
    };

    animate();
  }, [value, duration]);

  return <span>{displayValue}{suffix}</span>;
}
