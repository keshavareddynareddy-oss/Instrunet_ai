import { useEffect, useRef } from "react";

export default function Modal({ open, title, children, onClose }) {
  if (!open) return null;
  const overlayRef = useRef(null);

  useEffect(() => {
    overlayRef.current?.focus();
  }, []);

  const onKeyDown = (e) => {
    if (e.key === "Escape") onClose?.();
  };

  return (
    <div
      ref={overlayRef}
      className="modalOverlay"
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modalHeader">
          <div className="modalTitle">{title}</div>
          <button className="xbtn" onClick={onClose} aria-label="Close" type="button">
            x
          </button>
        </div>
        <div className="modalBody">{children}</div>
      </div>
    </div>
  );
}

