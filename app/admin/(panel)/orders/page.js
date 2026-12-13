'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiCheck, FiChevronRight, FiMail, FiMessageCircle, FiPhone, FiSearch, FiX } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { smallImage } from '@/lib/images';
import { formatPrice } from '@/lib/utils';
import { useAdmin } from '@/components/admin/AdminProvider';
import ConfirmModal from '@/components/admin/ConfirmModal';

const STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const FLOW = ['new', 'confirmed', 'shipped', 'delivered'];
const TABS = [['', 'All'], ...STATUSES.map((s) => [s, s[0].toUpperCase() + s.slice(1)])];
const NEXT_LABEL = { new: 'Confirm order', confirmed: 'Mark as shipped', shipped: 'Mark as delivered' };
const toDate = (d) => new Date(String(d).replace(' ', 'T'));
const fmtDate = (d) => toDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtTime = (d) => toDate(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

function Thumbs({ items = [] }) {
  const shown = items.slice(0, 3);
  return (
    <span className="othumbs">
      {shown.map((i, n) => (i.image_path
        ? <img key={n} src={smallImage(i.image_path, i.image_variants)} alt="" />
        : <span key={n} className="othumbs__ph" />))}
      {items.length > 3 && <span className="othumbs__more">+{items.length - 3}</span>}
    </span>
  );
}

export default function AdminOrders() {
  const { toast, onError } = useAdmin();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [st, setSt] = useState({ loading: true, rows: [], meta: {} });
  const [detail, setDetail] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setSt((s) => ({ ...s, loading: true }));
    try {
      const r = await adminFetch(`/admin/orders?page=${page}&limit=12&status=${status}&q=${encodeURIComponent(query)}`);
      setSt({ loading: false, rows: r.data || [], meta: r.meta || {} });
    } catch (e) { onError(e); setSt((s) => ({ ...s, loading: false })); }
  }, [page, status, query, onError]);
  useEffect(() => { load(); }, [load]);

  const open = useCallback(async (id) => {
    try { setDetail((await adminFetch(`/admin/orders/${id}`)).data); } catch (e) { onError(e); }
  }, [onError]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('open');
    if (id) open(id);
  }, [open]);

  useEffect(() => {
    if (!detail) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && !cancelling) setDetail(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail, cancelling]);

  const change = async (id, next) => {
    try {
      setSt((s) => ({ ...s, rows: s.rows.map((r) => (r.id === id ? { ...r, status: next } : r)) }));
      await adminFetch(`/admin/orders/${id}`, { method: 'PATCH', body: { status: next } });
      toast(`Order marked ${next}`); load();
      if (detail?.id === id) setDetail((d) => ({ ...d, status: next }));
    } catch (e) { onError(e); load(); }
  };

  const counts = st.meta.counts || {};
  const total = Number(st.meta.total) || 0;
  const from = total ? (page - 1) * 12 + 1 : 0;
  const to = Math.min(page * 12, total);
  const stepAt = detail ? FLOW.indexOf(detail.status) : -1;

  return (
    <div className="panel">
      <div className="panel__head">
        <div>
          <h1>Orders</h1>
          <p className="panel__sub">Confirm, ship and track every order. Payment is cash on delivery.</p>
        </div>
      </div>
      <div className="listbar">
        <div className="tabs" role="tablist">
          {TABS.map(([v, l]) => (
            <button key={v} role="tab" aria-selected={status === v} className={status === v ? 'is-active' : ''} onClick={() => { setStatus(v); setPage(1); }}>
              {l}{counts[v || 'all'] !== undefined && <span className="tabs__n">{counts[v || 'all']}</span>}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(q.trim()); }} className="searchbox">
          <FiSearch aria-hidden="true" />
          <input placeholder="Search order #, name or phone" aria-label="Search orders" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
      </div>
      <div className={`table-wrap${st.loading && st.rows.length ? ' is-refreshing' : ''}`} aria-busy={st.loading}>
        <table className="table">
          <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th aria-label="Open" /></tr></thead>
          <tbody>
            {st.loading && !st.rows.length ? <tr><td colSpan={6}>Loading…</td></tr> : !st.rows.length ? <tr><td colSpan={6}>No orders found.</td></tr>
              : st.rows.map((o) => (
                <tr key={o.id} className={detail?.id === o.id ? 'is-selected' : ''}>
                  <td><strong>{o.order_number}</strong><br /><small>{fmtDate(o.created_at)} · {fmtTime(o.created_at)}</small></td>
                  <td>{o.customer_name}<br /><small><a href={`tel:+91${o.phone}`} >+91 {o.phone}</a></small></td>
                  <td><span className="oitems"><Thumbs items={o.items} /><small>{o.items_count} {o.items_count === 1 ? 'item' : 'items'}</small></span></td>
                  <td><strong>{formatPrice(o.total)}</strong>{o.coupon_code && <><br /><small>{o.coupon_code}</small></>}</td>
                  <td>
                    <select className={`status status--${o.status}`} value={o.status} onChange={(e) => change(o.id, e.target.value)} disabled={o.status === 'cancelled'} aria-label={`Status of ${o.order_number}`}>
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="table__go"><button className="icb" onClick={() => open(o.id)} data-row-open aria-label={`View order ${o.order_number}`}><FiChevronRight aria-hidden="true" /></button></td>
                </tr>))}
          </tbody>
        </table>
      </div>
      {total > 0 && (
        <div className="pager">
          <span>Showing {from}–{to} of {total}</span>
          {Number(st.meta.pages) > 1 && (
            <div className="pager__btns">
              <button className="btn btn--sm btn--outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page} of {st.meta.pages}</span>
              <button className="btn btn--sm btn--outline" disabled={page >= st.meta.pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </div>
      )}

      {detail && (
        <div className="drawer-backdrop" onClick={() => setDetail(null)}>
          <aside className="drawer" role="dialog" aria-modal="true" aria-label={`Order ${detail.order_number}`} onClick={(e) => e.stopPropagation()}>
            <header className="drawer__head">
              <div>
                <h2>Order {detail.order_number}</h2>
                <small>{fmtDate(detail.created_at)} at {fmtTime(detail.created_at)}</small>
              </div>
              <span className={`spill spill--${detail.status}`}>{detail.status}</span>
              <button className="icb" onClick={() => setDetail(null)} aria-label="Close"><FiX aria-hidden="true" /></button>
            </header>

            <div className="drawer__body">
              {detail.status === 'cancelled' ? (
                <p className="drawer__notice">Cancelled orders can’t be reopened. Stock was returned.</p>
              ) : (
                <>
                  <ol className="steps">
                    {FLOW.map((s, n) => (
                      <li key={s} className={n < stepAt ? 'is-done' : n === stepAt ? 'is-current' : ''}>
                        <span>{n < stepAt ? <FiCheck aria-hidden="true" /> : n + 1}</span>{s}
                      </li>
                    ))}
                  </ol>
                  <div className="drawer__status">
                    <select className="drawer__select" value={detail.status} onChange={(e) => change(detail.id, e.target.value)} aria-label="Order status">
                      {STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
                    </select>
                    {NEXT_LABEL[detail.status] && (
                      <button className="btn" onClick={() => change(detail.id, FLOW[stepAt + 1])}>{NEXT_LABEL[detail.status]}</button>
                    )}
                  </div>
                </>
              )}

              <section className="dcard">
                <h3>Customer</h3>
                <p><strong>{detail.customer_name}</strong><br />+91 {detail.phone}{detail.email && <><br />{detail.email}</>}</p>
                <div className="dcard__actions">
                  <a className="btn btn--sm btn--wa" href={`https://wa.me/91${detail.phone}`} target="_blank" rel="noreferrer"><FiMessageCircle aria-hidden="true" />WhatsApp</a>
                  <a className="btn btn--sm btn--outline" href={`tel:+91${detail.phone}`}><FiPhone aria-hidden="true" />Call</a>
                  {detail.email && <a className="btn btn--sm btn--outline" href={`mailto:${detail.email}`}><FiMail aria-hidden="true" />Email</a>}
                </div>
              </section>

              <section className="dcard">
                <h3>Ship to</h3>
                <p>{detail.address}<br />{detail.city}, {detail.state} {detail.pincode}</p>
              </section>

              {detail.notes && (
                <section className="dcard dcard--note">
                  <h3>Note from customer</h3>
                  <p>{detail.notes}</p>
                </section>
              )}

              <section className="dcard">
                <h3>Items ({detail.items_count ?? detail.items.reduce((n, i) => n + i.qty, 0)})</h3>
                <ul className="ditems">
                  {detail.items.map((i, n) => (
                    <li key={n}>
                      {i.image_path ? <img src={smallImage(i.image_path, i.image_variants)} alt="" /> : <span className="othumbs__ph" />}
                      <span className="ditems__t">{i.title}<small>{i.qty} × {formatPrice(i.unit_price ?? i.price)}{i.unit_price < i.price && <s>{formatPrice(i.price)}</s>}</small></span>
                      <strong>{formatPrice(i.line_total ?? i.qty * i.price)}</strong>
                    </li>
                  ))}
                </ul>
                <dl className="dtotals">
                  <div><dt>Subtotal</dt><dd>{formatPrice(detail.subtotal)}</dd></div>
                  {detail.discount > 0 && <div className="is-off"><dt>Coupon {detail.coupon_code}</dt><dd>−{formatPrice(detail.discount)}</dd></div>}
                  <div><dt>Shipping</dt><dd>{detail.shipping ? formatPrice(detail.shipping) : 'Free'}</dd></div>
                  <div className="is-total"><dt>Total <small>Cash on delivery</small></dt><dd>{formatPrice(detail.total)}</dd></div>
                </dl>
              </section>
            </div>

            {detail.status !== 'cancelled' && (
              <footer className="drawer__foot">
                <button className="btn btn--outline drawer__cancel" onClick={() => setCancelling(true)}>Cancel order</button>
              </footer>
            )}
          </aside>
        </div>
      )}
      <ConfirmModal
        open={cancelling}
        title="Cancel this order?"
        confirmText="Cancel order"
        cancelText="Keep order"
        message={`Cancel order ${detail?.order_number}? Stock will be returned and it can’t be reopened.`}
        onConfirm={async () => { await change(detail.id, 'cancelled'); setCancelling(false); }}
        onCancel={() => setCancelling(false)}
      />
    </div>
  );
}
