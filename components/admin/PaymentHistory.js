'use client';
import { useEffect, useId, useState } from 'react';
import { FiChevronDown } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { formatPrice } from '@/lib/utils';

export const EVENT_LABEL = {
  'payment.created': 'Payment page created',
  'payment.create_failed': 'Could not create payment page',
  'payment.attempt_state': 'PhonePe state changed',
  'payment.completed': 'Payment completed',
  'payment.completed_late': 'Payment completed after release',
  'payment.failed': 'Payment failed',
  'payment.expired': 'Payment expired',
  'payment.review': 'Payment needs review',
  'refund.requested': 'Refund requested',
  'refund.request_failed': 'Refund request failed',
  'refund.retry': 'Refund retried',
  'refund.pending': 'Refund processing',
  'refund.completed': 'Refund completed',
  'refund.failed': 'Refund failed',
  'webhook.received': 'Webhook received',
  'webhook.rejected': 'Webhook rejected',
};
export const SOURCE_LABEL = {
  webhook: 'PhonePe webhook',
  polling: 'Background check',
  status_page: 'Customer status page',
  checkout: 'Checkout',
  admin: 'Admin',
  system: 'System',
};
export const TONE = { completed: 'ok', completed_late: 'ok', failed: 'bad', expired: 'bad', review: 'warn', rejected: 'bad', request_failed: 'bad', create_failed: 'bad' };

const when = (d) =>
  new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function PaymentHistory({ orderId, lastUpdate, refreshKey, onError }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(false);
  const bodyId = useId();

  useEffect(() => {
    setOpen(false);
  }, [orderId]);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setRows(null);
    adminFetch(`/admin/orders/${orderId}/payment-events`)
      .then((r) => live && setRows(r.data || []))
      .catch((e) => {
        if (!live) return;
        setRows([]);
        onError?.(e);
      });
    return () => { live = false; };
  }, [open, orderId, refreshKey, onError]);

  return (
    <section className="dcard">
      <h3 className="phist__title">
        <button type="button" className="phist__toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((v) => !v)}>
          Payment history
          <FiChevronDown className="phist__chev" aria-hidden="true" />
        </button>
      </h3>
      {lastUpdate?.at && (
        <p className="phist__last">
          Last updated by <strong>{SOURCE_LABEL[lastUpdate.source] || lastUpdate.source}</strong>
          {' · '}{EVENT_LABEL[lastUpdate.event] || lastUpdate.event}{' · '}{when(lastUpdate.at)}
        </p>
      )}
      {open && (
      <div id={bodyId} className="phist__body">
      {rows === null ? (
        <p className="phist__empty">Loading…</p>
      ) : !rows.length ? (
        <p className="phist__empty">No payment events recorded for this order.</p>
      ) : (
        <ol className="phist">
          {rows.map((e) => {
            const tone = TONE[e.event.split('.').slice(1).join('.')] || (e.kind === 'webhook' ? 'info' : '');
            const ids = [
              e.merchant_refund_id || e.merchant_order_id,
              e.refund_id || e.phonepe_order_id,
              e.transaction_id,
            ].filter(Boolean);
            return (
              <li key={e.id} className={`phist__item${tone ? ` phist__item--${tone}` : ''}`}>
                <div className="phist__head">
                  <strong>{EVENT_LABEL[e.event] || e.event}</strong>
                  <time dateTime={e.created_at}>{when(e.created_at)}</time>
                </div>
                <div className="phist__meta">
                  <span className="phist__src">{SOURCE_LABEL[e.source] || e.source}</span>
                  {e.phonepe_event && <code>{e.phonepe_event}</code>}
                  {(e.previous_state || e.state) && <span>{e.previous_state ? `${e.previous_state} → ` : ''}{e.state}</span>}
                  {e.amount_paise != null && <span>{formatPrice(e.amount_paise / 100)}</span>}
                  {e.actor && <span>by {e.actor}</span>}
                  {e.verified === false && <span className="phist__bad">signature not verified</span>}
                </div>
                {ids.length > 0 && <div className="phist__ids">{ids.map((id) => <code key={id}>{id}</code>)}</div>}
                {(e.error_code || e.note) && (
                  <div className="phist__note">{e.error_code && <span className="phist__bad">{e.error_code}</span>}{e.error_code && e.note ? ' · ' : ''}{e.note}</div>
                )}
                {e.payload && (
                  <details className="phist__raw">
                    <summary>Webhook body as received</summary>
                    <pre>{JSON.stringify(e.payload, null, 2)}</pre>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      )}
      </div>
      )}
    </section>
  );
}
