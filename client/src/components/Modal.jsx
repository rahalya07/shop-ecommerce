
import { useEffect } from 'react';
import { Icon } from './Icons.jsx';

export default function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-2 sm:p-3"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="card max-h-[calc(100dvh-1rem)] w-full max-w-md overflow-y-auto p-3 overscroll-contain sm:max-h-[calc(100dvh-1.5rem)] sm:p-4"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
          <h2 className="text-base font-bold">{title}</h2>

          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-muted hover:bg-surface-2 hover:text-ink"
          >
            <Icon.Close className="h-4 w-4" />
          </button>
        </div>

        {/* Compact Content */}
        <div className="text-sm">
          {children}
        </div>
      </div>
    </div>
  );
}
