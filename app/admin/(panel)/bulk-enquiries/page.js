'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import useDialogFocus from '@/components/admin/useDialogFocus';
import { FiCheckCircle, FiChevronRight, FiFileText, FiMail, FiMessageCircle, FiMoreHorizontal, FiPackage, FiMapPin, FiPhone, FiPhoneCall, FiStar, FiTrash2, FiX, FiXCircle } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { useAdmin } from '@/components/admin/AdminProvider';
import ConfirmModal from '@/components/admin/ConfirmModal';

const STATUS = {
  new: { label: 'New', Icon: FiStar },
  contacted: { label: 'Contacted', Icon: FiPhoneCall },
  quoted: { label: 'Quoted', Icon: FiFileText },
  won: { label: 'Won', Icon: FiCheckCircle },
  lost: { label: 'Lost', Icon: FiXCircle },
};
const STATUSES = Object.keys(STATUS);
const fmtDate = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const fmtDay = (d) => {
  const date = new Date(d);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
};
const fmtTime = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const place = (r) => [r.city, r.state].filter(Boolean).join(', ');
const stop = (e) => e.stopPropagation();

function StatusIcon({ status }) {
  const { label, Icon } = STATUS[status] || STATUS.new;
  return <span className={`bestat bestat--${status}`} title={label} role="img" aria-label={label}><Icon aria-hidden="true" /></span>;
}

export default function AdminBulkEnquiries() {
  const { toast, onError } = useAdmin();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [st, setSt] = useState({ loading: true, rows: [], meta: {} });
  const [detail, setDetail] = useState(null);
  const dialogRef = useRef(null);
  useDialogFocus(dialogRef, !!detail);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [del, setDel] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [menu, setMenu] = useState(null);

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

  useEffect(() => {
    if (!menu) return undefined;
    const close = () => setMenu(null);
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('click', close, true);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', close, true); window.removeEventListener('keydown', onKey); };
  }, [menu]);

  const open = async (id) => {
    setMenu(null);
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
  const empty = st.loading ? 'Loading…' : !st.rows.length ? (query || status ? 'No enquiries match.' : 'No bulk enquiries yet.') : null;
  const wa = (r) => `https://wa.me/91${r.phone}`;

  return (
    <div className="panel">
      <div className="panel__head"><div><h1>Bulk enquiries</h1><p className="panel__sub">Wholesale requests from the bulk order form.</p></div>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(q.trim()); }} className="searchbar">
          <input placeholder="Search name, business, phone or email" aria-label="Search bulk enquiries" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn btn--sm">Search</button>
        </form>
      </div>

      <div className="bechips" role="tablist">
        {[['', 'All'], ...STATUSES.map((s) => [s, STATUS[s].label])].map(([v, l]) => {
          const n = counts[v || 'all'];
          const Icon = v && STATUS[v].Icon;
          return (
            <button key={v} role="tab" aria-selected={status === v} className={status === v ? 'is-active' : ''} onClick={() => { setStatus(v); setPage(1); }}>
              {Icon && <Icon className={`bechips__icon bechips__icon--${v}`} aria-hidden="true" />}{l}{n ? <span className="bechips__n">{n}</span> : null}
            </button>
          );
        })}
      </div>

      <table className="table bulkenq">
        <thead><tr><th className="bulkenq__st"><span className="sr-only">Status</span></th><th>Customer</th><th>Enquiry</th><th>Location</th><th>Received</th><th className="bulkenq__act"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {empty ? <tr><td colSpan={6}>{empty}</td></tr> : st.rows.map((r) => (
            <tr key={r.id} className="bulkenq__row" onClick={() => open(r.id)}>
              <td className="bulkenq__st"><StatusIcon status={r.status} /></td>
              <td>
                <button className="bulkenq__name" data-row-open onClick={(e) => { stop(e); open(r.id); }}>{r.name}</button>
                {r.business_name && <small className="bulkenq__sub">{r.business_name}</small>}
              </td>
              <td>
                <span className="bulkenq__one" title={r.product_title || 'General enquiry'}>{r.product_title || 'General enquiry'}</span>
                <small className="bulkenq__sub">{r.quantity} pcs</small>
              </td>
              <td><span className="bulkenq__one" title={place(r)}>{place(r)}</span></td>
              <td>{fmtDay(r.created_at)}<small className="bulkenq__sub">{fmtTime(r.created_at)}</small></td>
              <td className="bulkenq__act" onClick={stop}>
                <span className="bulkenq__actions">
                  <a className="iconbtn bulkenq__wa" href={wa(r)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${r.name}`} title="WhatsApp"><FiMessageCircle aria-hidden="true" /></a>
                  <span className="bemenu">
                    <button className="iconbtn" aria-label={`More actions for ${r.name}`} aria-haspopup="menu" aria-expanded={menu === r.id} onClick={(e) => { stop(e); setMenu(menu === r.id ? null : r.id); }}><FiMoreHorizontal aria-hidden="true" /></button>
                    {menu === r.id && (
                      <span className="bemenu__list" role="menu">
                        <a role="menuitem" href={`tel:+91${r.phone}`}><FiPhone aria-hidden="true" /> Call +91 {r.phone}</a>
                        {r.email && <a role="menuitem" href={`mailto:${r.email}`}><FiMail aria-hidden="true" /> Email</a>}
                        <button role="menuitem" className="bemenu__danger" onClick={() => { setMenu(null); setDel(r); }}><FiTrash2 aria-hidden="true" /> Delete</button>
                      </span>
                    )}
                  </span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="becards">
        {empty ? <p className="becards__empty">{empty}</p> : st.rows.map((r) => (
          <article key={r.id} className="becard" onClick={() => open(r.id)}>
            <div className="becard__top">
              <div className="becard__who">
                <strong>{r.name}</strong>
                <small>{[r.business_name, `${fmtDay(r.created_at)}, ${fmtTime(r.created_at)}`].filter(Boolean).join(' · ')}</small>
              </div>
              <StatusIcon status={r.status} />
            </div>
            <p className="becard__product">{r.product_title || 'General enquiry'}</p>
            <div className="becard__meta">
              <span><FiPackage aria-hidden="true" /> {r.quantity} pcs</span>
              {place(r) && <span className="becard__place"><FiMapPin aria-hidden="true" /> <span>{place(r)}</span></span>}
            </div>
            <div className="becard__actions" onClick={stop}>
              <a href={`tel:+91${r.phone}`}><FiPhone aria-hidden="true" /> Call</a>
              <a href={wa(r)} target="_blank" rel="noreferrer" className="becard__wa"><FiMessageCircle aria-hidden="true" /> WhatsApp</a>
              <button onClick={() => open(r.id)} aria-label={`Open enquiry from ${r.name}`}><FiChevronRight aria-hidden="true" /></button>
            </div>
          </article>
        ))}
      </div>

      {Number(st.meta.pages) > 1 && (
        <div className="pagination">
          <button className="btn btn--sm btn--outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Prev</button>
          <span>Page {page} / {st.meta.pages}</span>
          <button className="btn btn--sm btn--outline" disabled={page >= st.meta.pages} onClick={() => setPage(page + 1)}>Next ›</button>
        </div>)}

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div ref={dialogRef} className="modal enqmodal" role="dialog" aria-modal="true" aria-label={`Bulk enquiry from ${detail.name}`} onClick={stop}>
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
                <a className="enqmodal__chip enqmodal__chip--wa" href={wa(detail)} target="_blank" rel="noreferrer"><FiMessageCircle aria-hidden="true" /> WhatsApp</a>
                {detail.email && <a className="enqmodal__chip" href={`mailto:${detail.email}`}><FiMail aria-hidden="true" /> {detail.email}</a>}
              </div>

              <dl className="enqmodal__facts">
                <div className="enqmodal__wide"><dt>Product</dt><dd>{detail.product_title || 'General enquiry'}</dd></div>
                <div><dt>Quantity</dt><dd>{detail.quantity}</dd></div>
                <div><dt>Location</dt><dd>{place(detail)}</dd></div>
              </dl>

              {detail.message && (
                <div className="enqmodal__msg"><h4>Requirements</h4><p>{detail.message}</p></div>
              )}

              <div className="field" role="radiogroup" aria-labelledby="be-status">
                <span className="enqmodal__label" id="be-status">Status</span>
                <div className="bestatus">
                  {STATUSES.map((s) => {
                    const { label, Icon } = STATUS[s];
                    const on = detail.status === s;
                    return (
                      <button key={s} type="button" role="radio" aria-checked={on} className={`bestatus__opt bestatus__opt--${s} ${on ? 'is-on' : ''}`} onClick={() => !on && change(detail.id, s)}>
                        <Icon aria-hidden="true" /> {label}
                      </button>
                    );
                  })}
                </div>
              </div>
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
