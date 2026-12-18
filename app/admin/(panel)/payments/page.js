'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import useDialogFocus from '@/components/admin/useDialogFocus';
import { FiChevronRight, FiDownload, FiSearch, FiX } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { formatPrice } from '@/lib/utils';
import { useAdmin } from '@/components/admin/AdminProvider';
import FilterMenu, { RANGE_OPTIONS } from '@/components/admin/FilterMenu';
import { EVENT_LABEL, SOURCE_LABEL, TONE } from '@/components/admin/PaymentHistory';
import { Pager, day, downloadCsv, ipName, qs, stamp, time } from '@/components/admin/audit';

const TABS = [['', 'All', 'all'], ['payments', 'Payments', 'payments'], ['refunds', 'Refunds', 'refunds'], ['webhooks', 'Webhooks', 'webhooks']];
const SOURCES = [{ value: '', label: 'Any' }, ...['webhook', 'polling', 'status_page', 'checkout', 'admin'].map((v) => ({ value: v, label: SOURCE_LABEL[v] }))];
const FLAGS = [
  ['refund_failed', 'Refunds failed', 'r'],
  ['review', 'Needs review', 'a'],
  ['unrefunded', 'Cancelled, not refunded', 'a'],
  ['webhook_rejected', 'Webhooks rejected', 'r'],
];

const SOURCE_SHORT = { webhook: 'Webhook', polling: 'Background check', status_page: 'Status page', checkout: 'Checkout', admin: 'Admin' };

const toneOf = (e) => TONE[e.event.split('.').slice(1).join('.')] || '';
const rupees = (p) => (p == null ? null : formatPrice(p / 100));

function Field({ label, children }) {
  if (children == null || children === '' || children === false) return null;
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

function EventDrawer({ e, onClose }) {
  const ref = useRef(null);
  useDialogFocus(ref);
  useEffect(() => {
    const onKey = (k) => { if (k.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const code = (v) => (v ? <code>{v}</code> : null);
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside ref={ref} className="drawer" role="dialog" aria-modal="true" aria-label={EVENT_LABEL[e.event] || e.event} onClick={(x) => x.stopPropagation()}>
        <header className="drawer__head">
          <div>
            <h2><span className={`adot adot--${toneOf(e)}`} />{EVENT_LABEL[e.event] || e.event}</h2>
            <small>{stamp(e.created_at)}</small>
          </div>
          <button className="icb" onClick={onClose} aria-label="Close"><FiX aria-hidden="true" /></button>
        </header>
        <div className="drawer__body">
          <section className="dcard">
            <h3>What happened</h3>
            <dl className="dtotals">
              <Field label="Source">{SOURCE_LABEL[e.source] || e.source}{e.actor ? ` · ${e.actor}` : ''}</Field>
              <Field label="State">{e.previous_state ? `${e.previous_state} → ${e.state}` : e.state}</Field>
              <Field label="Amount">{rupees(e.amount_paise)}</Field>
              <Field label="Error">{e.error_code}</Field>
              <Field label="Note">{e.note}</Field>
            </dl>
          </section>
          <section className="dcard">
            <h3>References</h3>
            <dl className="dtotals">
              <Field label="Order">{e.order ? <Link href={`/admin/orders?open=${e.order}`}>{e.order_number}</Link> : e.order_number}</Field>
              <Field label="Merchant order ID">{code(e.merchant_order_id)}</Field>
              <Field label="PhonePe order ID">{code(e.phonepe_order_id)}</Field>
              <Field label="Transaction ID">{code(e.transaction_id)}</Field>
              <Field label="Merchant refund ID">{code(e.merchant_refund_id)}</Field>
              <Field label="PhonePe refund ID">{code(e.refund_id)}</Field>
            </dl>
          </section>
          {e.kind === 'webhook' && (
            <section className="dcard">
              <h3>Webhook</h3>
              <dl className="dtotals">
                <Field label="PhonePe event">{code(e.phonepe_event)}</Field>
                <Field label="Signature">{e.verified === false ? <span className="atext--bad">Not verified</span> : `Verified${e.auth_variant ? ` (${e.auth_variant})` : ''}`}</Field>
                <Field label="Sent from">{e.ip && ipName(e.ip)}</Field>
              </dl>
              {e.payload && (
                <details className="phist__raw">
                  <summary>Body as received</summary>
                  <pre>{JSON.stringify(e.payload, null, 2)}</pre>
                </details>
              )}
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}

export default function AdminPayments() {
  const { onError } = useAdmin();
  const [type, setType] = useState('');
  const [source, setSource] = useState('');
  const [range, setRange] = useState('7d');
  const [flag, setFlag] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [st, setSt] = useState({ loading: true, rows: [], meta: {} });
  const [sel, setSel] = useState(null);
  const [exporting, setExporting] = useState(false);

  const params = { type, source, range, flag, q: query };
  const load = useCallback(async () => {
    setSt((s) => ({ ...s, loading: true }));
    try {
      const r = await adminFetch(`/admin/audit/payments?${qs({ type, source, range, flag, q: query, page, limit: 25 })}`);
      setSt({ loading: false, rows: r.data || [], meta: r.meta || {} });
    } catch (e) { onError(e); setSt((s) => ({ ...s, loading: false })); }
  }, [type, source, range, flag, query, page, onError]);
  useEffect(() => { load(); }, [load]);

  const reset = (fn) => (v) => { fn(v); setPage(1); };
  const counts = st.meta.counts || {};
  const flags = st.meta.flags || {};
  const close = useCallback(() => setSel(null), []);

  const exportCsv = async () => {
    setExporting(true);
    try { await downloadCsv(`/admin/audit/payments.csv?${qs(params)}`); } catch (e) { onError(e); }
    setExporting(false);
  };

  return (
    <div className="panel">
      <div className="panel__head">
        <div>
          <h1>Payments</h1>
          <p className="panel__sub">Every PhonePe payment, refund and webhook, with what triggered it.</p>
        </div>
        <button className="btn btn--outline btn--sm" onClick={exportCsv} disabled={exporting}><FiDownload aria-hidden="true" />{exporting ? 'Exporting…' : 'Export CSV'}</button>
      </div>

      {FLAGS.some(([k]) => flags[k] > 0) && (
        <div className="aflags">
          {FLAGS.filter(([k]) => flags[k] > 0 || flag === k).map(([k, label, tone]) => (
            <button key={k} type="button" className={`aflag aflag--${tone}${flag === k ? ' is-on' : ''}`} aria-pressed={flag === k} onClick={() => reset(setFlag)(flag === k ? '' : k)}>
              <b>{flags[k] || 0}</b>{label}{flag === k && <FiX aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}

      <div className="listbar">
        <div className="tabs" role="tablist">
          {TABS.map(([v, l, c]) => (
            <button key={v} role="tab" aria-selected={type === v} className={type === v ? 'is-active' : ''} onClick={() => reset(setType)(v)}>
              {l}{counts[c] !== undefined && <span className="tabs__n">{counts[c]}</span>}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(q.trim()); }} className="searchbox">
          <FiSearch aria-hidden="true" />
          <input placeholder="Order, transaction or refund ID" aria-label="Search payments" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
      </div>
      <div className="afilters">
        <FilterMenu label="Source" value={source} options={SOURCES} onChange={reset(setSource)} />
        {/* Order flags list every event of those orders, whatever the date */}
        {(!flag || flag === 'webhook_rejected') && <FilterMenu label="Date" value={range} defaultValue="7d" options={RANGE_OPTIONS} onChange={reset(setRange)} />}
      </div>

      <div className={`table-wrap${st.loading && st.rows.length ? ' is-refreshing' : ''}`} aria-busy={st.loading}>
        <table className="table atable">
          <thead><tr><th>When</th><th>Order</th><th>Event</th><th>Amount</th><th>Source</th><th><span className="visually-hidden">Open</span></th></tr></thead>
          <tbody>
            {st.loading && !st.rows.length ? <tr><td colSpan={6}>Loading…</td></tr> : !st.rows.length ? <tr><td colSpan={6}>No payment events match these filters.</td></tr>
              : st.rows.map((e) => (
                <tr key={e.id} className={`is-clickable${sel?.id === e.id ? ' is-selected' : ''}`} onClick={() => setSel(e)}>
                  <td>{day(e.created_at)}<br /><small>{time(e.created_at)}</small></td>
                  <td>{e.order_number ? <code className="amono">{e.order_number}</code> : <span className="amuted">—</span>}</td>
                  <td><span className={`adot adot--${toneOf(e)}`} />{EVENT_LABEL[e.event] || e.event}{e.previous_state && <><br /><small>{e.previous_state} → {e.state}</small></>}</td>
                  <td>{e.amount_paise != null ? <strong>{rupees(e.amount_paise)}</strong> : <span className="amuted">—</span>}</td>
                  <td className="amuted">{SOURCE_SHORT[e.source] || e.source}{e.actor && <><br /><small>{e.actor}</small></>}</td>
                  <td className="table__go"><button className="icb" onClick={(x) => { x.stopPropagation(); setSel(e); }} aria-label="View event"><FiChevronRight aria-hidden="true" /></button></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Pager meta={st.meta} page={page} setPage={setPage} noun="events" />

      {sel && <EventDrawer e={sel} onClose={close} />}
    </div>
  );
}
