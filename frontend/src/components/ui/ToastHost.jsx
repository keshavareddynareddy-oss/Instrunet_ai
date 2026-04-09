import { useState, useEffect } from "react";
import { useApp } from "../../hooks/useApp.js";

export default function ToastHost() {
  const { toasts, removeToast } = useApp();

  return (
    <div className="toastHost" aria-live="polite" aria-relevant="additions">
      {toasts.map((toast, index) => (
        <EnhancedToast
          key={toast.id}
          toast={toast}
          onRemove={() => removeToast?.(toast.id)}
          style={{ animationDelay: `${index * 0.1}s` }}
        />
      ))}
    </div>
  );
}

function EnhancedToast({ toast, onRemove, style }) {
  const [isVisible, setIsVisible] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (isHovered) return; // Don't auto-remove when hovered

    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onRemove, 300); // Wait for exit animation
    }, toast.duration || 4000);

    return () => clearTimeout(timer);
  }, [toast.duration, onRemove, isHovered]);

  const handleClick = () => {
    setIsVisible(false);
    setTimeout(onRemove, 300);
  };

  const handleMouseEnter = () => setIsHovered(true);
  const handleMouseLeave = () => setIsHovered(false);

  return (
    <div
      className={`toast ${toast.type || 'info'} ${isVisible ? 'visible' : 'hidden'} ${isHovered ? 'hovered' : ''}`}
      style={style}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="toast-icon">
        {toast.type === 'success' && '✓'}
        {toast.type === 'error' && '✕'}
        {toast.type === 'warning' && '⚠'}
        {(!toast.type || toast.type === 'info') && 'ℹ'}
      </div>
      <div className="toast-content">
        <div className="t">{toast.title}</div>
        {toast.desc && <div className="d">{toast.desc}</div>}
      </div>
      <button className="toast-close" onClick={handleClick} aria-label="Close">
        ×
      </button>
      <div className="toast-progress" />
    </div>
  );
}

