'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { smallImage } from '@/lib/images';
import { apiUrl } from '@/lib/api';

export default function ProductSearch({ onSelect }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return undefined;
    setLoading(true);
    const timer = setTimeout(async () => {
      const qs = new URLSearchParams({ limit: 12, sort: 'name_asc' });
      if (q.trim()) qs.set('q', q.trim());
      try {
        const res = await fetch(apiUrl(`/products?${qs}`));
        const json = await res.json();
        setRows(json.data || []);
        setActive(0);
      } catch {
        setRows([]);
      } finally {
        setLoading(false);
      }
    }, q ? 250 : 0);
    return () => clearTimeout(timer);
  }, [q, open]);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const pick = (p) => {
    onSelect(p);
    setQ('');
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => Math.min(rows.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter' && open && rows[active]) { e.preventDefault(); pick(rows[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="bulk-search" ref={root}>
      <input
        id="bulk-product"
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && rows[active] ? `${listId}-${active}` : undefined}
        placeholder="Search products (optional)"
        value={q}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={onKeyDown}
      />
      {open && (
        <ul className="bulk-search__list" role="listbox" id={listId}>
          {loading && !rows.length && <li className="bulk-search__status">Searching…</li>}
          {!loading && !rows.length && <li className="bulk-search__status">No products found.</li>}
          {rows.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`bulk-search__option ${i === active ? 'is-active' : ''}`}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => { e.preventDefault(); pick(p); }}
            >
              {p.primary_image ? <img src={smallImage(p.primary_image, p.primary_image_variants)} alt="" /> : <span className="bulk-search__noimg" />}
              <span>
                <strong>{p.title}</strong>
                {(p.category_name || p.subcategory_name) && (
                  <small>{[p.category_name, p.subcategory_name].filter(Boolean).join(' › ')}</small>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
