'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { FiChevronDown } from 'react-icons/fi';

// Pill button that opens a small option list; it shows as set when the value differs from the default
export default function FilterMenu({ label, value, options, onChange, defaultValue = options[0].value }) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState(0);
  const root = useRef(null);
  const listId = useId();
  const current = options.find((o) => o.value === value) || options[0];
  const isSet = value !== defaultValue;

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    if (open) root.current?.querySelectorAll('[role="option"]')[focus]?.focus();
  }, [open, focus]);

  const pick = (v) => { onChange(v); setOpen(false); root.current?.querySelector('button')?.focus(); };

  const onKey = (e) => {
    if (e.key === 'Escape') { setOpen(false); root.current?.querySelector('button')?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setFocus((f) => Math.min(options.length - 1, f + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setFocus((f) => Math.max(0, f - 1)); }
  };

  return (
    <div className="fmenu" ref={root} onKeyDown={onKey}>
      <button
        type="button"
        className={`fmenu__btn${isSet ? ' is-set' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => { setFocus(Math.max(0, options.indexOf(current))); setOpen(!open); }}
      >
        <span className="fmenu__label">{label}</span>
        {current.label}
        <FiChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="fmenu__list" role="listbox" id={listId} aria-label={label}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              className={o.value === value ? 'is-on' : ''}
              onClick={() => pick(o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const RANGE_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
];
