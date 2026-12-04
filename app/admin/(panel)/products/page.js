'use client';
import Link from 'next/link';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/api';
import { smallImage } from '@/lib/images';
import { formatPrice } from '@/lib/utils';
import { useAdmin } from '@/components/admin/AdminProvider';
import ConfirmModal from '@/components/admin/ConfirmModal';

export default function AdminProducts() {
  const { toast, onError } = useAdmin();
  const [page, setPage] = useState(1);
  const [st, setSt] = useState({ loading: true, rows: [], meta: {} });
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cats, setCats] = useState([]);
  const [filter, setFilter] = useState(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    setFilter({ category: sp.get('category') || '', subcategory: sp.get('subcategory') || '' });
    adminFetch('/admin/categories').then((r) => setCats(r.data || [])).catch(onError);
  }, [onError]);

  const load = useCallback(async () => {
    if (!filter) return;
    setSt((s) => ({ ...s, loading: true }));
    const qs = new URLSearchParams({ page, limit: 10 });
    if (filter.category) qs.set('category', filter.category);
    if (filter.subcategory) qs.set('subcategory', filter.subcategory);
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

  const toggle = async (row) => {
    try { await adminFetch(`/admin/products/${row.id}`, { method: 'PATCH', body: { status: Number(row.status) ? 0 : 1 } }); load(); }
    catch (e) { onError(e); }
  };
  const confirmDelete = async () => {
    setBusy(true);
    try { await adminFetch(`/admin/products/${del.id}`, { method: 'DELETE' }); toast('Product deleted'); setDel(null); load(); }
    catch (e) { onError(e); } finally { setBusy(false); }
  };

  return (
    <div className="panel">
      <div className="panel__head"><h1>Products</h1><Link href="/admin/products/new" className="btn btn--sm">+ Add product</Link></div>
      <div className="searchbar searchbar--filters">
        <select aria-label="Filter by category" value={filter?.category || ''} onChange={(e) => applyFilter({ category: e.target.value, subcategory: '' })}>
          <option value="">All categories</option>
          {topCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {subCats.length > 0 && (
          <select aria-label="Filter by subcategory" value={filter?.subcategory || ''} onChange={(e) => applyFilter({ ...filter, subcategory: e.target.value })}>
            <option value="">All subcategories</option>
            {subCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="none">Needs a subcategory</option>
          </select>
        )}
        {(filter?.category || filter?.subcategory) && <button className="btn btn--sm btn--outline" onClick={() => applyFilter({ category: '', subcategory: '' })}>Clear</button>}
        {!st.loading && <span className="catcount">{st.meta.total ?? 0} products</span>}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th className="table__media">Image</th><th>Title</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {st.loading ? <tr><td colSpan={7}>Loading…</td></tr>
              : !st.rows.length ? <tr><td colSpan={7}>{filter?.category ? 'No products match these filters.' : 'No products yet.'}</td></tr>
              : st.rows.map((r) => (
                <tr key={r.id}>
                  <td className="table__media">{r.primary_image ? <img className="table__thumb" src={smallImage(r.primary_image, r.primary_image_variants)} alt="" /> : <div className="table__thumb" />}</td>
                  <td><Link className="table__link" href={`/admin/products/${r.id}`} data-row-open>{r.title}</Link></td><td>{r.category_name ? <>{r.category_name}{r.subcategory_name && <> › {r.subcategory_name}</>}</> : '—'}</td>
                  <td>{r.sale_price ? <>{formatPrice(r.sale_price)} <s>{formatPrice(r.price)}</s></> : formatPrice(r.price)}</td>
                  <td>{r.stock}</td>
                  <td><button className={`badge ${Number(r.status) ? 'badge--ok' : 'badge--off'}`} style={{ border: 0, cursor: 'pointer' }} onClick={() => toggle(r)}>{Number(r.status) ? 'Active' : 'Inactive'}</button></td>
                  <td><div className="table__actions"><Link className="iconbtn" href={`/admin/products/${r.id}`} aria-label={`Edit ${r.title}`} title="Edit"><FiEdit2 aria-hidden="true" /></Link><button className="iconbtn iconbtn--danger" onClick={() => setDel(r)} aria-label={`Delete ${r.title}`} title="Delete"><FiTrash2 aria-hidden="true" /></button></div></td>
                </tr>))}
          </tbody>
        </table>
      </div>
      {Number(st.meta.pages) > 1 && (
        <div className="pagination">
          <button className="btn btn--sm btn--outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Prev</button>
          <span>Page {page} / {st.meta.pages}</span>
          <button className="btn btn--sm btn--outline" disabled={page >= st.meta.pages} onClick={() => setPage(page + 1)}>Next ›</button>
        </div>)}
      <ConfirmModal open={!!del} message={`Delete “${del?.title}”? Its images will be removed too.`} busy={busy} onConfirm={confirmDelete} onCancel={() => setDel(null)} />
    </div>
  );
}
