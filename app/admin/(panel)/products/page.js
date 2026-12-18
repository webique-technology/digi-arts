'use client';
import Link from 'next/link';
import { FiAlertTriangle, FiEdit2, FiExternalLink, FiPlus, FiSearch, FiStar, FiTrash2, FiX } from 'react-icons/fi';
import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/api';
import { smallImage } from '@/lib/images';
import { formatPrice } from '@/lib/utils';
import { useAdmin } from '@/components/admin/AdminProvider';
import ConfirmModal from '@/components/admin/ConfirmModal';

const LIMIT = 10;
const EMPTY = { category: '', subcategory: '', stock: '', q: '' };

export default function AdminProducts() {
  const { toast, onError } = useAdmin();
  const [page, setPage] = useState(1);
  const [st, setSt] = useState({ loading: true, rows: [], meta: {} });
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cats, setCats] = useState([]);
  const [filter, setFilter] = useState(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const initial = { ...EMPTY };
    Object.keys(EMPTY).forEach((k) => { initial[k] = sp.get(k) || ''; });
    setFilter(initial);
    setQ(initial.q);
    adminFetch('/admin/categories').then((r) => setCats(r.data || [])).catch(onError);
  }, [onError]);

  const load = useCallback(async () => {
    if (!filter) return;
    setSt((s) => ({ ...s, loading: true }));
    const qs = new URLSearchParams({ page, limit: LIMIT });
    Object.entries(filter).forEach(([k, v]) => v && qs.set(k, v));
    try { const r = await adminFetch(`/admin/products?${qs}`); setSt({ loading: false, rows: r.data || [], meta: r.meta || {} }); }
    catch (e) { onError(e); setSt((s) => ({ ...s, loading: false })); }
  }, [page, filter, onError]);
  useEffect(() => { load(); }, [load]);

  const topCats = cats.filter((c) => !c.parent_id);
  const subCats = cats.filter((c) => filter?.category && String(c.parent_id) === filter.category);
  const applyFilter = (next) => {
    setPage(1);
    setFilter(next);
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v));
    window.history.replaceState(null, '', `${window.location.pathname}${qs.size ? `?${qs}` : ''}`);
  };
  const filtered = filter && Object.values(filter).some(Boolean);

  const patch = async (row, body, msg) => {
    setSt((s) => ({ ...s, rows: s.rows.map((r) => (r.id === row.id ? { ...r, ...body } : r)) }));
    try { await adminFetch(`/admin/products/${row.id}`, { method: 'PATCH', body }); if (msg) toast(msg); }
    catch (e) { onError(e); load(); }
  };
  const confirmDelete = async () => {
    setBusy(true);
    try { await adminFetch(`/admin/products/${del.id}`, { method: 'DELETE' }); toast('Product deleted'); setDel(null); load(); }
    catch (e) { onError(e); } finally { setBusy(false); }
  };

  const total = Number(st.meta.total) || 0;

  return (
    <div className="panel">
      <div className="panel__head">
        <div>
          <h1>Products</h1>
          <p className="panel__sub">{st.loading && !total ? 'Loading catalogue…' : `${total} ${filtered ? 'matching' : 'in your catalogue'}`}</p>
        </div>
        <Link href="/admin/products/new" className="btn"><FiPlus aria-hidden="true" />Add product</Link>
      </div>

      <div className="filters">
        <form className="searchbox" onSubmit={(e) => { e.preventDefault(); applyFilter({ ...filter, q: q.trim() }); }}>
          <FiSearch aria-hidden="true" />
          <input placeholder="Search by title or slug" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <select className="filters__select" aria-label="Filter by category" value={filter?.category || ''} onChange={(e) => applyFilter({ ...filter, category: e.target.value, subcategory: '' })}>
          <option value="">All categories</option>
          {topCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {subCats.length > 0 && (
          <select className="filters__select" aria-label="Filter by subcategory" value={filter?.subcategory === 'none' ? '' : filter?.subcategory || ''} onChange={(e) => applyFilter({ ...filter, subcategory: e.target.value })}>
            <option value="">All subcategories</option>
            {subCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {subCats.length > 0 && (
          <button type="button" className={`chip${filter?.subcategory === 'none' ? ' is-on' : ''}`} aria-pressed={filter?.subcategory === 'none'} onClick={() => applyFilter({ ...filter, subcategory: filter?.subcategory === 'none' ? '' : 'none' })}>
            Needs a subcategory
          </button>
        )}
        <button type="button" className={`chip${filter?.stock === 'low' ? ' is-on' : ''}`} aria-pressed={filter?.stock === 'low'} onClick={() => applyFilter({ ...filter, stock: filter?.stock === 'low' ? '' : 'low' })}>
          <FiAlertTriangle aria-hidden="true" />Low stock
        </button>
        {filtered && <button type="button" className="chip chip--clear" onClick={() => { setQ(''); applyFilter(EMPTY); }}><FiX aria-hidden="true" />Clear</button>}
      </div>

      <div className={`table-wrap${st.loading && st.rows.length ? ' is-refreshing' : ''}`} aria-busy={st.loading}>
        <table className="table table--products">
          <thead><tr><th className="table__media"><span className="visually-hidden">Image</span></th><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th className="table__c table__wrap">Best seller</th><th>Active</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
          <tbody>
            {st.loading && !st.rows.length ? <tr><td colSpan={8}>Loading…</td></tr>
              : !st.rows.length ? <tr><td colSpan={8}>{filtered ? 'No products match these filters.' : 'No products yet.'}</td></tr>
              : st.rows.map((r) => {
                const on = Number(r.status) === 1;
                const best = Number(r.is_bestseller) === 1;
                const stock = Number(r.stock);
                const off = r.sale_price && Number(r.sale_price) < Number(r.price) ? Math.round((1 - r.sale_price / r.price) * 100) : 0;
                return (
                  <tr key={r.id} className={on ? '' : 'is-muted'}>
                    <td className="table__media">{r.primary_image ? <img className="table__thumb" src={smallImage(r.primary_image, r.primary_image_variants)} alt="" /> : <div className="table__thumb" />}</td>
                    <td className="table__prod">
                      <Link className="table__link" href={`/admin/products/${r.id}`} data-row-open>{r.title}</Link>
                      <small>/{r.slug}</small>
                    </td>
                    <td className="table__nowrap">{r.category_name ? <>{r.category_name}<br />{r.subcategory_name ? <small>› {r.subcategory_name}</small> : <small className="table__flag">› No subcategory</small>}</> : '—'}</td>
                    <td className="table__nowrap">
                      <strong>{formatPrice(off ? r.sale_price : r.price)}</strong>
                      {off > 0 && <><br /><small><s>{formatPrice(r.price)}</s> · {off}% off</small></>}
                    </td>
                    <td>{stock <= 3 ? <span className="spill spill--low">{stock ? `${stock} left` : 'Sold out'}</span> : <span className="table__num">{stock}</span>}</td>
                    <td className="table__c">
                      <button className={`bstar${best ? ' is-on' : ''}`} aria-pressed={best} aria-label={best ? `Remove ${r.title} from best sellers` : `Mark ${r.title} as best seller`} title={best ? 'Shown on home page' : 'Not a best seller'} onClick={() => patch(r, { is_bestseller: best ? 0 : 1 }, best ? 'Removed from best sellers' : 'Marked as best seller')}>
                        <FiStar aria-hidden="true" />
                      </button>
                    </td>
                    <td>
                      <button role="switch" aria-checked={on} className="switch" aria-label={`${r.title} is ${on ? 'active' : 'inactive'}`} onClick={() => patch(r, { status: on ? 0 : 1 }, on ? 'Product hidden from store' : 'Product is live')}><span /></button>
                    </td>
                    <td>
                      <div className="table__actions">
                        <Link className="icb" href={`/admin/products/${r.id}`} aria-label={`Edit ${r.title}`} title="Edit"><FiEdit2 aria-hidden="true" /></Link>
                        <a className="icb" href={`/products/${r.slug}`} target="_blank" rel="noreferrer" aria-label={`View ${r.title} in store`} title="View in store"><FiExternalLink aria-hidden="true" /></a>
                        <button className="icb icb--danger" onClick={() => setDel(r)} aria-label={`Delete ${r.title}`} title="Delete"><FiTrash2 aria-hidden="true" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      {total > 0 && (
        <div className="pager">
          <span>Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {total}</span>
          {Number(st.meta.pages) > 1 && (
            <div className="pager__btns">
              <button className="btn btn--sm btn--outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page} of {st.meta.pages}</span>
              <button className="btn btn--sm btn--outline" disabled={page >= st.meta.pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </div>
      )}
      <ConfirmModal open={!!del} message={`Delete “${del?.title}”? Its images will be removed too.`} busy={busy} onConfirm={confirmDelete} onCancel={() => setDel(null)} />
    </div>
  );
}
