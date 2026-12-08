import { useEffect, useRef } from 'react';
import { AlertCircleIcon } from './Icons.jsx';

export default function ConfirmDialog({ title, children, confirmLabel, onConfirm, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialog__head">
          <span className="dialog__icon">
            <AlertCircleIcon size={20} />
          </span>
          <h2 id="dlg-title">{title}</h2>
        </div>
        <p>{children}</p>
        <div className="dialog__actions">
          <button ref={ref} type="button" className="btn btn--ghost" onClick={onClose}>
            Keep parcel
          </button>
          <button type="button" className="btn btn--danger-solid" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
