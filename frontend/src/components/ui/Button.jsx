import { useState, useRef } from "react";

export default function Button({
  variant = "primary",
  className = "",
  loading = false,
  disabled = false,
  children,
  onClick,
  ...props
}) {
  const [ripples, setRipples] = useState([]);
  const buttonRef = useRef(null);

  const cls = variant === "primary" ? "primaryBtn" : variant === "danger" ? "batchBtn" : "tab";

  const handleClick = (e) => {
    if (disabled || loading) return;

    // Create ripple effect
    const button = buttonRef.current;
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;

    const newRipple = {
      id: Date.now(),
      x,
      y,
      size,
    };

    setRipples(prev => [...prev, newRipple]);

    // Remove ripple after animation
    setTimeout(() => {
      setRipples(prev => prev.filter(ripple => ripple.id !== newRipple.id));
    }, 600);

    // Call original onClick
    onClick?.(e);
  };

  return (
    <button
      ref={buttonRef}
      className={`${cls} ${className} ${loading ? 'loading' : ''} ${disabled ? 'disabled' : ''}`.trim()}
      onClick={handleClick}
      disabled={disabled || loading}
      {...props}
    >
      {ripples.map(ripple => (
        <span
          key={ripple.id}
          className="ripple"
          style={{
            left: ripple.x,
            top: ripple.y,
            width: ripple.size,
            height: ripple.size,
          }}
        />
      ))}
      {loading && <span className="spinner" />}
      <span className="button-content">{children}</span>
    </button>
  );
}

