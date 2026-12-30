'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import useDialogFocus from '@/components/admin/useDialogFocus';
import { FiCheck, FiChevronRight, FiMail, FiMessageCircle, FiPhone, FiPrinter, FiRotateCcw, FiSearch, FiTrash2, FiX, FiXCircle } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { smallImage } from '@/lib/images';
import { formatPrice } from '@/lib/utils';
import { useAdmin } from '@/components/admin/AdminProvider';
import ConfirmModal from '@/components/admin/ConfirmModal';
import ShipmentCard from '@/components/admin/ShipmentCard';
import PaymentHistory from '@/components/admin/PaymentHistory';
import OrderActivity from '@/components/admin/OrderActivity';
import CopyText from '@/components/admin/CopyText';
import { PRINT_DOCS, openPrintDoc } from '@/components/admin/printDoc';

const STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const FLOW = ['new', 'confirmed', 'shipped', 'delivered'];
const TABS = [['', 'All'], ...STATUSES.map((s) => [s, s[0].toUpperCase() + s.slice(1)])];
const NEXT_LABEL = { new: 'Confirm order', confirmed: 'Mark as shipped', shipped: 'Mark as delivered' };
const awbOf = (o) => o.shipment?.awb;
const printable = (o) => o.shipment?.provider === 'shiprocket' && o.shipment?.awb && o.status !== 'cancelled';
const toDate = (d) => new Date(String(d).replace(' ', 'T'));
const fmtDate = (d) => toDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtTime = (d) => toDate(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

const PAY_STATUS = { paid: 'Paid', review: 'Needs review', pending: 'Awaiting payment', failed: 'Failed', expired: 'Expired' };
const PAY_MODE = { UPI_INTENT: 'UPI', UPI_COLLECT: 'UPI', UPI_QR: 'UPI QR', CARD: 'Card', NET_BANKING: 'Net banking' };
const isOnline = (o) => o.payment_method === 'phonepe';
const isPaidOnline = (o) => isOnline(o) && o.payment_status === 'paid';
// Paid online orders are cancelled only through Cancel & refund, so the money goes back
const statusOptions = (o) => (isPaidOnline(o) ? STATUSES.filter((s) => s !== 'cancelled') : STATUSES);
// Mirrors the server's rule: paid, shipping or refunding orders have to be settled before they can be deleted
const canDelete = (o) => {
  if (o.payment_status === 'pending' || ['INITIATING', 'PENDING'].includes(o.refund?.state)) return false;
  if (['cancelled', 'delivered'].includes(o.status)) return true;
  return !isPaidOnline(o) && !(o.shipment?.provider === 'shiprocket' && o.shipment.sr_order_id);
};
const REFUND_STATE = { INITIATING: 'Sending to PhonePe', PENDING: 'Processing', COMPLETED: 'Refunded', FAILED: 'Failed' };
const payLabel = (o) => (isOnline(o) ? `PhonePe · ${PAY_STATUS[o.payment_status] || o.payment_status}` : 'Cash on delivery');
// The PhonePe order that was paid, else the latest attempt
const phonePeAttempt = (o) => {
  const attempts = o.payment?.attempts || [];
  return attempts.find((a) => a.merchant_order_id === o.payment?.merchant_order_id) || attempts[attempts.length - 1] || null;
};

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
  const drawerRef = useRef(null);
  useDialogFocus(drawerRef, !!detail);
  const [cancelling, setCancelling] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [picked, setPicked] = useState([]);
  const [printing, setPrinting] = useState('');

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
    const onKey = (e) => { if (e.key === 'Escape' && !cancelling && !deleting) setDetail(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail, cancelling, deleting]);

  const change = async (id, next) => {
    try {
      setSt((s) => ({ ...s, rows: s.rows.map((r) => (r.id === id ? { ...r, status: next } : r)) }));
      await adminFetch(`/admin/orders/${id}`, { method: 'PATCH', body: { status: next } });
      toast(`Order marked ${next}`); load();
      if (detail?.id === id) setDetail((d) => ({ ...d, status: next }));
    } catch (e) { onError(e); load(); }
  };

  const removeOrder = async (confirm) => {
    setDeleteBusy(true);
    try {
      const r = await adminFetch(`/admin/orders/${detail.id}`, { method: 'DELETE', body: { confirm } });
      setDeleting(false);
      setDetail(null);
      toast(r.message || 'Order deleted');
      if (st.rows.length === 1 && page > 1) setPage(page - 1); else load();
    } catch (e) { onError(e); } finally { setDeleteBusy(false); }
  };

  const [refundBusy, setRefundBusy] = useState(false);
  const refundAction = async (path) => {
    setRefundBusy(true);
    try {
      const r = await adminFetch(`/admin/orders/${detail.id}/${path}`, { method: 'POST' });
      setDetail(r.data);
      toast(r.message || 'Refund updated');
      load();
    } catch (e) { onError(e); } finally { setRefundBusy(false); }
  };
  const cancelAndRefund = () => refundAction('cancel-refund');
  const retryRefund = () => refundAction('refund/retry');

  const shipmentUpdated = (o) => {
    setDetail(o);
    setSt((s) => ({ ...s, rows: s.rows.map((r) => (r.id === o.id ? o : r)) }));
  };

  const counts = st.meta.counts || {};
  const total = Number(st.meta.total) || 0;
  const from = total ? (page - 1) * 12 + 1 : 0;
  const to = Math.min(page * 12, total);
  const stepAt = detail ? FLOW.indexOf(detail.status) : -1;
  const stepDone = (n) => n < stepAt || (n === stepAt && n === FLOW.length - 1);

  const printableRows = st.rows.filter(printable);
  const pickedHere = picked.filter((id) => printableRows.some((r) => r.id === id));
  const allPicked = printableRows.length > 0 && pickedHere.length === printableRows.length;
  const togglePick = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const bulkPrint = async (doc) => {
    setPrinting(doc);
    try {
      const r = await openPrintDoc('/admin/orders/shipments/print', { doc, ids: pickedHere });
      if (r.data.skipped?.length) toast(`Skipped ${r.data.skipped.join(', ')}: no Shiprocket shipment`, 'error');
    } catch (e) { onError(e); } finally { setPrinting(''); }
  };

  return (
    <div className="panel">
      <div className="panel__head">
        <div>
          <h1>Orders</h1>
          <p className="panel__sub">Confirm, ship and track every order. Online orders appear here once PhonePe confirms the payment.</p>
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
      {pickedHere.length > 0 && (
        <div className="bulkbar" role="region" aria-label="Selected orders">
          <strong>{pickedHere.length} selected</strong>
          <span className="bulkbar__label"><FiPrinter aria-hidden="true" /> Print</span>
          {PRINT_DOCS.map(([doc, label]) => (
            <button key={doc} className="btn btn--sm btn--outline" onClick={() => bulkPrint(doc)} disabled={!!printing}>{printing === doc ? 'Preparing…' : `${label}${pickedHere.length > 1 ? 's' : ''}`}</button>
          ))}
          <button className="btn-link" onClick={() => setPicked([])}>Clear</button>
        </div>
      )}
      <div className={`table-wrap${st.loading && st.rows.length ? ' is-refreshing' : ''}`} aria-busy={st.loading}>
        <table className="table">
          <thead><tr><th className="table__pick">{printableRows.length > 0 && <input type="checkbox" checked={allPicked} onChange={() => setPicked(allPicked ? [] : printableRows.map((r) => r.id))} aria-label="Select all shipped orders on this page for printing" />}</th><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th><span className="visually-hidden">Open</span></th></tr></thead>
          <tbody>
            {st.loading && !st.rows.length ? <tr><td colSpan={7}>Loading…</td></tr> : !st.rows.length ? <tr><td colSpan={7}>No orders found.</td></tr>
              : st.rows.map((o) => (
                <tr key={o.id} className={detail?.id === o.id ? 'is-selected' : ''}>
                  <td className="table__pick">{printable(o) && <input type="checkbox" checked={picked.includes(o.id)} onChange={() => togglePick(o.id)} aria-label={`Select ${o.order_number} for printing`} />}</td>
                  <td><CopyText value={o.order_number} label="order number" code={false} className="copytext--strong" /><br /><small>{fmtDate(o.created_at)} · {fmtTime(o.created_at)}</small></td>
                  <td>{o.customer_name}<br /><small><a href={`tel:+91${o.phone}`} >+91 {o.phone}</a></small></td>
                  <td><span className="oitems"><Thumbs items={o.items} /><small>{o.items_count} {o.items_count === 1 ? 'item' : 'items'}</small></span></td>
                  <td><strong>{formatPrice(o.total)}</strong><br /><small className={`pay pay--${isOnline(o) ? o.payment_status : 'cod'}`}>{payLabel(o)}</small>{o.coupon_code && <><br /><small>{o.coupon_code}</small></>}</td>
                  <td>
                    <select className={`status status--${o.status}`} value={o.status} onChange={(e) => change(o.id, e.target.value)} disabled={o.status === 'cancelled'} aria-label={`Status of ${o.order_number}`}>
                      {statusOptions(o).map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {awbOf(o) && <><br /><small>AWB {awbOf(o)}</small></>}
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
          <aside ref={drawerRef} className="drawer" role="dialog" aria-modal="true" aria-label={`Order ${detail.order_number}`} onClick={(e) => e.stopPropagation()}>
            <header className="drawer__head">
              <div>
                <h2>Order <CopyText value={detail.order_number} label="order number" code={false} /></h2>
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
                      <li key={s} className={stepDone(n) ? 'is-done' : n === stepAt ? 'is-current' : ''}>
                        <span>{stepDone(n) ? <FiCheck aria-hidden="true" /> : n + 1}</span>{s}
                      </li>
                    ))}
                  </ol>
                  <div className="drawer__status">
                    <select className="drawer__select" value={detail.status} onChange={(e) => change(detail.id, e.target.value)} aria-label="Order status">
                      {statusOptions(detail).map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
                    </select>
                    {NEXT_LABEL[detail.status] && (
                      <button className="btn" onClick={() => change(detail.id, FLOW[stepAt + 1])}>{NEXT_LABEL[detail.status]}</button>
                    )}
                  </div>
                </>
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
                  <div className="is-total"><dt>Total <small>{isOnline(detail) ? (detail.payment_status === 'paid' ? 'Paid via PhonePe' : payLabel(detail)) : 'Cash on delivery'}</small></dt><dd>{formatPrice(detail.total)}</dd></div>
                </dl>
              </section>

              {detail.notes && (
                <section className="dcard dcard--note">
                  <h3>Note from customer</h3>
                  <p>{detail.notes}</p>
                </section>
              )}

              <ShipmentCard order={detail} onUpdated={shipmentUpdated} toast={toast} onError={onError} />

              <section className="dcard">
                <h3>Payment</h3>
                {isOnline(detail) ? (() => {
                  const a = phonePeAttempt(detail);
                  const p = detail.payment || {};
                  return (
                    <dl className="dtotals">
                      <div><dt>Method</dt><dd>PhonePe{p.mode ? ` · ${PAY_MODE[p.mode] || p.mode}` : ''}</dd></div>
                      <div><dt>Status</dt><dd>{PAY_STATUS[detail.payment_status] || detail.payment_status}</dd></div>
                      {p.amount_paise != null && <div><dt>Amount paid</dt><dd>{formatPrice(p.amount_paise / 100)}</dd></div>}
                      {a?.phonepe_order_id && <div><dt>PhonePe order ID</dt><dd><CopyText value={a.phonepe_order_id} label="PhonePe order ID" /></dd></div>}
                      {a?.merchant_order_id && <div><dt>Merchant order ID</dt><dd><CopyText value={a.merchant_order_id} label="merchant order ID" /></dd></div>}
                      {p.transaction_id && <div><dt>Transaction ID</dt><dd><CopyText value={p.transaction_id} label="transaction ID" /></dd></div>}
                      {p.paid_at && <div><dt>Paid on</dt><dd>{fmtDate(p.paid_at)} at {fmtTime(p.paid_at)}</dd></div>}
                      {p.error_code && <div><dt>Note</dt><dd>{p.error_code === 'AMOUNT_MISMATCH' ? 'Amount charged does not match the order total' : p.error_code}</dd></div>}
                      {detail.refund?.state && (
                        <>
                          <div><dt>Refund</dt><dd><span className={`pay pay--refund-${detail.refund.state.toLowerCase()}`}>{REFUND_STATE[detail.refund.state] || detail.refund.state}</span></dd></div>
                          <div><dt>Refund amount</dt><dd>{formatPrice(detail.refund.amount_paise / 100)}</dd></div>
                          {detail.refund.refund_id && <div><dt>PhonePe refund ID</dt><dd><CopyText value={detail.refund.refund_id} label="refund ID" /></dd></div>}
                          <div><dt>Merchant refund ID</dt><dd><CopyText value={detail.refund.merchant_refund_id} label="merchant refund ID" /></dd></div>
                          {detail.refund.requested_at && <div><dt>Requested</dt><dd>{fmtDate(detail.refund.requested_at)} at {fmtTime(detail.refund.requested_at)}{detail.refund.requested_by ? ` by ${detail.refund.requested_by}` : ''}</dd></div>}
                          {detail.refund.completed_at && <div><dt>Refunded on</dt><dd>{fmtDate(detail.refund.completed_at)} at {fmtTime(detail.refund.completed_at)}</dd></div>}
                          {detail.refund.error_code && <div><dt>Refund error</dt><dd>{detail.refund.error_code}</dd></div>}
                        </>
                      )}
                    </dl>
                  );
                })() : <p>Cash on delivery</p>}
                {['INITIATING', 'PENDING'].includes(detail.refund?.state) && (
                  <div className="dcard__actions"><button className="btn btn--sm btn--outline" disabled={refundBusy} onClick={() => open(detail.id)}>Check refund status</button></div>
                )}
                {detail.refund?.state === 'FAILED' && (
                  <div className="dcard__actions"><button className="btn btn--sm" disabled={refundBusy} onClick={retryRefund}>Retry refund</button></div>
                )}
              </section>

              {isOnline(detail) && (
                <PaymentHistory
                  orderId={detail.id}
                  lastUpdate={detail.payment_last_update}
                  refreshKey={`${detail.payment_last_update?.event_id || ''}:${detail.refund?.state || ''}`}
                  onError={onError}
                />
              )}

              <OrderActivity orderId={detail.id} refreshKey={`${detail.status}:${detail.refund?.state || ''}:${detail.shipment?.awb || ''}`} onError={onError} />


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
                <h3>Shipping address</h3>
                <p>{detail.address}<br />{detail.city}, {detail.state} {detail.pincode}</p>
              </section>
            </div>

            <footer className="drawer__foot">
              {isPaidOnline(detail) && !detail.refund?.state ? (
                <button className="btn btn--danger drawer__cancel" disabled={refundBusy} onClick={() => setCancelling(true)}>
                  {detail.status === 'cancelled' ? <FiRotateCcw aria-hidden="true" /> : <FiXCircle aria-hidden="true" />}
                  {detail.status === 'cancelled' ? 'Refund' : 'Cancel & refund'} {formatPrice((detail.payment?.amount_paise ?? detail.total * 100) / 100)}
                </button>
              ) : detail.status !== 'cancelled' && !isPaidOnline(detail) && (
                <button className="btn btn--danger drawer__cancel" onClick={() => setCancelling(true)}><FiXCircle aria-hidden="true" />Cancel order</button>
              )}
              {canDelete(detail) && (
                <button className="btn btn--outline btn--danger-outline drawer__delete" onClick={() => setDeleting(true)}><FiTrash2 aria-hidden="true" />Delete order</button>
              )}
            </footer>
          </aside>
        </div>
      )}
      <ConfirmModal
        open={cancelling}
        title={detail && isPaidOnline(detail) ? (detail.status === 'cancelled' ? 'Refund this order?' : 'Cancel and refund this order?') : 'Cancel this order?'}
        confirmText={detail && isPaidOnline(detail) ? (detail.status === 'cancelled' ? 'Refund' : 'Cancel & refund') : 'Cancel order'}
        cancelText="Keep order"
        message={detail && isPaidOnline(detail)
          ? `${detail.status === 'cancelled' ? '' : `Cancel order ${detail.order_number} and return its stock. `}${formatPrice((detail.payment?.amount_paise ?? detail.total * 100) / 100)} will be refunded to the customer's original payment method through PhonePe. This can’t be undone.`
          : `Cancel order ${detail?.order_number}? Stock will be returned and it can’t be reopened.`}
        onConfirm={async () => { if (detail && isPaidOnline(detail)) await cancelAndRefund(); else await change(detail.id, 'cancelled'); setCancelling(false); }}
        onCancel={() => setCancelling(false)}
      />
      <ConfirmModal
        open={deleting && !!detail}
        title="Delete this order?"
        phrase="delete order"
        confirmText="Delete order"
        cancelText="Keep order"
        message={`Order ${detail?.order_number} will be permanently removed, also from the customer’s account. This can’t be undone.${detail && isPaidOnline(detail) && detail.refund?.state !== 'COMPLETED' ? ' The payment for this order has not been refunded, and deleting it will not refund it.' : ''}`}
        busy={deleteBusy}
        onConfirm={removeOrder}
        onCancel={() => { if (!deleteBusy) setDeleting(false); }}
      />
    </div>
  );
}
