'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { FiChevronDown, FiImage, FiSearch, FiX } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { smallImage } from '@/lib/images';
import { useAdmin } from './AdminProvider';

const PAGE = 20;

function Thumb({ product }) {
  const [broken, setBroken] = useState(false);
  if (!product.primary_image || broken) return <span className="ppicker__thumb ppicker__thumb--empty"><FiImage aria-hidden="true" /></span>;
  return <img className="ppicker__thumb" src={smallImage(product.primary_image, product.primary_image_variants)} alt="" onError={() => setBroken(true)} />;
}

const Meta = ({ product }) => {
  const cat = [product.category_name, product.subcategory_name].filter(Boolean).join(' › ');
  const inactive = product.status !== undefined && !Number(product.status);
  if (!cat && !inactive) return null;
  return (
    <span className="ppicker__meta">
      {cat}
      {inactive && <span className="ppicker__off">Inactive</span>}
    </span>
  );
};

// Searchable product combobox that queries the server, so it works for any catalogue size.
// `value` is the selected product object (at least { id, title }), `onChange` receives a product or null.
export default function ProductPicker({ id, value, onChange, placeholder = 'Choose a product…', invalid }) {
  const { onError } = useAdmin();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState({ rows: [], total: 0, loading: false });
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const input = useRef(null);
  const list = useRef(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return undefined;
    setResults((r) => ({ ...r, loading: true }));
    const timer = setTimeout(async () => {
      const qs = new URLSearchParams({ limit: PAGE });
      if (q.trim()) qs.set('q', q.trim());
      try {
        const r = await adminFetch(`/admin/products?${qs}`);
        setResults({ rows: r.data || [], total: r.meta?.total ?? 0, loading: false });
        setActive(0);
      } catch (e) {
        onError(e);
        setResults((s) => ({ ...s, loading: false }));
      }
    }, q ? 250 : 0);
    return () => clearTimeout(timer);
  }, [q, open, onError]);

  useEffect(() => {
    if (!open) return undefined;
    input.current?.focus();
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const close = () => { setOpen(false); setQ(''); };
  const pick = (product) => { onChange(product); close(); };

  const onKeyDown = (e) => {
    const n = results.rows.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(n - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (results.rows[active]) pick(results.rows[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  };

  return (
    <div className={`ppicker ${open ? 'is-open' : ''} ${invalid ? 'is-invalid' : ''}`} ref={root}>
      <div className="ppicker__control">
        <button
          type="button"
          id={id}
          className={`ppicker__trigger ${value ? 'has-value' : ''}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => (open ? close() : setOpen(true))}
        >
          {value ? (
            <>
              {value.primary_image !== undefined && <Thumb product={value} />}
              <span className="ppicker__text">
                <span className="ppicker__title">{value.title}</span>
                <Meta product={value} />
              </span>
            </>
          ) : <span className="ppicker__placeholder">{placeholder}</span>}
          <FiChevronDown className="ppicker__chevron" aria-hidden="true" />
        </button>
        {value && (
          <button type="button" className="ppicker__clear" onClick={() => onChange(null)} aria-label="Remove linked product" title="Remove">
            <FiX aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div className="ppicker__popover">
          <div className="ppicker__search">
            <FiSearch aria-hidden="true" />
            <input
              ref={input}
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={results.rows[active] ? `${listId}-${active}` : undefined}
              aria-label="Search products"
              placeholder="Search by product name…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKeyDown}
            />
          </div>
          <ul className="ppicker__list" role="listbox" id={listId} ref={list}>
            {results.loading && !results.rows.length && <li className="ppicker__status">Searching…</li>}
            {!results.loading && !results.rows.length && <li className="ppicker__status">No products match “{q}”.</li>}
            {results.rows.map((p, i) => (
              <li
                key={p.id}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={value?.id === p.id}
                className={`ppicker__option ${i === active ? 'is-active' : ''} ${value?.id === p.id ? 'is-selected' : ''}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => { e.preventDefault(); pick(p); }}
              >
                <Thumb product={p} />
                <span className="ppicker__text">
                  <span className="ppicker__title">{p.title}</span>
                  <Meta product={p} />
                </span>
              </li>
            ))}
          </ul>
          {results.total > results.rows.length && (
            <div className="ppicker__foot">Showing {results.rows.length} of {results.total}. Type to narrow down.</div>
          )}
        </div>
      )}
    </div>
  );
}
