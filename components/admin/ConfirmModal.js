'use client';
import { useEffect, useRef, useState } from 'react';
import useDialogFocus from './useDialogFocus';

// phrase: when set, the admin has to type it before the confirm button works
export default function ConfirmModal({ open, title = 'Are you sure?', message, confirmText = 'Delete', cancelText = 'Cancel', busy, phrase, onConfirm, onCancel }) {
  const ref = useRef(null);
  const [typed, setTyped] = useState('');
  useDialogFocus(ref, open);
  useEffect(() => { if (open) setTyped(''); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && !busy) { e.stopImmediatePropagation(); onCancel(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, busy, onCancel]);
  if (!open) return null;
  const matches = !phrase || typed.trim().toLowerCase() === phrase.toLowerCase();
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p>{message}</p>
        {phrase && (
          <label className="modal__phrase">
            <span>Type <strong>{phrase}</strong> to confirm</span>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && matches && !busy) onConfirm(typed); }}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              disabled={busy}
            />
          </label>
        )}
        <div className="modal__actions">
          <button className="btn btn--outline btn--sm" onClick={onCancel} disabled={busy}>{cancelText}</button>
          <button className="btn btn--danger btn--sm" onClick={() => onConfirm(typed)} disabled={busy || !matches}>{busy ? 'Working…' : confirmText}</button>
        </div>
      </div>
    </div>
  );
}
