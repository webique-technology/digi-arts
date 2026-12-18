'use client';
import { useEffect, useRef } from 'react';
import useDialogFocus from './useDialogFocus';

export default function ConfirmModal({ open, title = 'Are you sure?', message, confirmText = 'Delete', cancelText = 'Cancel', busy, onConfirm, onCancel }) {
  const ref = useRef(null);
  useDialogFocus(ref, open);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && !busy) { e.stopImmediatePropagation(); onCancel(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, busy, onCancel]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="modal__actions">
          <button className="btn btn--outline btn--sm" onClick={onCancel} disabled={busy}>{cancelText}</button>
          <button className="btn btn--danger btn--sm" onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmText}</button>
        </div>
      </div>
    </div>
  );
}
