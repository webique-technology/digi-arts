'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiMail, FiMessageCircle, FiPhone, FiTrash2, FiX } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { useAdmin } from '@/components/admin/AdminProvider';
import ConfirmModal from '@/components/admin/ConfirmModal';

const STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost'];
const TABS = [['', 'All'], ...STATUSES.map((s) => [s, s[0].toUpperCase() + s.slice(1)])];
const fmtDate = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const stop = (e) => e.stopPropagation();

export default function AdminBulkEnquiries() {
  const { toast, onError } = useAdmin();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [st, setSt] = useState({ loading: true, rows: [], meta: {} });
  const [detail, setDetail] = useState(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [del, setDel] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setSt((s) => ({ ...s, loading: true }));
    try {
      const r = await adminFetch(`/admin/bulk-enquiries?page=${page}&limit=12&status=${status}&q=${encodeURIComponent(query)}`);
      setSt({ loading: false, rows: r.data || [], meta: r.meta || {} });
    } catch (e) { onError(e); setSt((s) => ({ ...s, loading: false })); }
  }, [page, status, query, onError]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!detail || del) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setDetail(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail, del]);

  const open = async (id) => {
    try {
      const d = (await adminFetch(`/admin/bulk-enquiries/${id}`)).data;
      setDetail(d); setNotes(d.admin_notes || '');
    } catch (e) { onError(e); }
  };
  const change = async (id, next) => {
    try {
      await adminFetch(`/admin/bulk-enquiries/${id}`, { method: 'PATCH', body: { status: next } });
      toast(`Enquiry marked ${next}`); load();
      if (detail?.id === id) setDetail({ ...detail, status: next });
    } catch (e) { onError(e); }
  };
  const saveNotes = async () => {
    setSaving(true);
    try {
      const r = await adminFetch(`/admin/bulk-enquiries/${detail.id}`, { method: 'PATCH', body: { admin_notes: notes } });
      setDetail(r.data); setNotes(r.data.admin_notes || ''); toast('Notes saved');
    } catch (e) { onError(e); } finally { setSaving(false); }
  };
  const remove = async () => {
    setDeleting(true);
    try {
      await adminFetch(`/admin/bulk-enquiries/${del.id}`, { method: 'DELETE' });
      toast('Enquiry deleted');
      if (detail?.id === del.id) setDetail(null);
      setDel(null);
      if (st.rows.length === 1 && page > 1) setPage(page - 1); else load();
    } catch (e) { onError(e); } finally { setDeleting(false); }
  };

  const counts = st.meta.counts || {};

  return (
    <div className="panel">
      <div className="panel__head"><h1>Bulk enquiries</h1>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(q.trim()); }} className="searchbar">
          <input placeholder="Search name, business, phone or email" aria-label="Search bulk enquiries" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn btn--sm">Search</button>
        </form>
      </div>
      <div className="tabs" role="tablist">{TABS.map(([v, l]) => {
        const n = counts[v || 'all'];
        return <button key={v} role="tab" aria-selected={status === v} className={status === v ? 'is-active' : ''} onClick={() => { setStatus(v); setPage(1); }}>{l}{n ? ` (${n})` : ''}</button>;
      })}</div>
      <div className="table-wrap">
        <table className="table bulkenq">
          <thead><tr><th>Customer</th><th>Date</th><th>Phone</th><th>Product</th><th>Qty</th><th>Location</th><th>Status</th><th /></tr></thead>
          <tbody>
            {st.loading ? <tr><td colSpan={8}>Loading…</td></tr> : !st.rows.length ? <tr><td colSpan={8}>{query || status ? 'No enquiries match.' : 'No bulk enquiries yet.'}</td></tr>
              : st.rows.map((r) => (
                <tr key={r.id} className="bulkenq__row" onClick={() => open(r.id)}>
                  <td><strong>{r.name}</strong>{r.business_name && <><br /><small>{r.business_name}</small></>}</td>
                  <td>{fmtDate(r.created_at)}</td>
                  <td><a href={`tel:+91${r.phone}`} onClick={stop}>+91 {r.phone}</a></td>
                  <td>{r.product_title || <small>General</small>}</td>
                  <td>{r.quantity}</td>
                  <td><span className="bulkenq__loc">{[r.city, r.state].filter(Boolean).join(', ')}</span></td>
                  <td onClick={stop}><select className={`status status--${r.status}`} value={r.status} onChange={(e) => change(r.id, e.target.value)} aria-label="Enquiry status">
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select></td>
                  <td onClick={stop}><span className="bulkenq__actions">
                    <button className="btn btn--sm btn--outline" onClick={() => open(r.id)}>View</button>
                    <button className="iconbtn iconbtn--danger" onClick={() => setDel(r)} aria-label={`Delete enquiry from ${r.name}`} title="Delete"><FiTrash2 aria-hidden="true" /></button>
                  </span></td>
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

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal enqmodal" role="dialog" aria-modal="true" aria-label={`Bulk enquiry from ${detail.name}`} onClick={stop}>
            <header className="enqmodal__head">
              <div>
                <h3>{detail.name}</h3>
                <p>{detail.business_name ? `${detail.business_name} · ` : ''}Received {fmtDate(detail.created_at)}</p>
              </div>
              <button className="enqmodal__x" onClick={() => setDetail(null)} aria-label="Close"><FiX aria-hidden="true" /></button>
            </header>

            <div className="enqmodal__body">
              <div className="enqmodal__contact">
                <a className="enqmodal__chip" href={`tel:+91${detail.phone}`}><FiPhone aria-hidden="true" /> +91 {detail.phone}</a>
                <a className="enqmodal__chip enqmodal__chip--wa" href={`https://wa.me/91${detail.phone}`} target="_blank" rel="noreferrer"><FiMessageCircle aria-hidden="true" /> WhatsApp</a>
                {detail.email && <a className="enqmodal__chip" href={`mailto:${detail.email}`}><FiMail aria-hidden="true" /> {detail.email}</a>}
              </div>

              <dl className="enqmodal__facts">
                <div className="enqmodal__wide"><dt>Product</dt><dd>{detail.product_title || 'General enquiry'}</dd></div>
                <div><dt>Quantity</dt><dd>{detail.quantity}</dd></div>
                <div><dt>Location</dt><dd>{[detail.city, detail.state].filter(Boolean).join(', ')}</dd></div>
              </dl>

              {detail.message && (
                <div className="enqmodal__msg"><h4>Requirements</h4><p>{detail.message}</p></div>
              )}

              <div className="field"><label htmlFor="be-status">Status</label>
                <select id="be-status" className={`status status--${detail.status}`} value={detail.status} onChange={(e) => change(detail.id, e.target.value)}>{STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</select></div>
              <div className="field" style={{ marginBottom: 0 }}><label htmlFor="be-notes">Admin notes</label>
                <textarea id="be-notes" rows={4} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Quote sent, follow-up date, etc." /></div>
            </div>

            <footer className="enqmodal__foot">
              <button className="enqmodal__delete" onClick={() => setDel(detail)}><FiTrash2 aria-hidden="true" /> Delete enquiry</button>
              <div className="enqmodal__buttons">
                <button className="btn btn--sm btn--outline" onClick={() => setDetail(null)}>Close</button>
                <button className="btn btn--sm" onClick={saveNotes} disabled={saving || notes === (detail.admin_notes || '')}>{saving ? 'Saving…' : 'Save notes'}</button>
              </div>
            </footer>
          </div>
        </div>
      )}
      <ConfirmModal open={!!del} message={`Delete the bulk enquiry from ${del?.name}?`} busy={deleting} onConfirm={remove} onCancel={() => setDel(null)} />
    </div>
  );
}
