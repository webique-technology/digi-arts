'use client';
import { useEffect, useId, useState } from 'react';
import { FiCheckCircle, FiChevronDown, FiCreditCard, FiEdit3, FiPackage, FiTruck, FiXCircle } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { pretty, val } from './audit';

const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// Shiprocket bookkeeping that only matters when debugging; kept behind "Details"
const NOISY = /^shipment\.(sr_|courier_id|package|tracking|shipped_at|provider)/;

const LABELS = {
  status: 'Status',
  payment_status: 'Payment',
  'shipment.courier': 'Courier',
  'shipment.awb': 'AWB',
  'shipment.etd': 'Expected delivery',
  'shipment.pickup_scheduled_at': 'Pickup',
  'shipment.pickup_requested_at': 'Pickup requested',
  notes: 'Note',
  admin_note: 'Note',
};

const label = (f) => LABELS[f] || (f.startsWith('sms.') ? `${cap(f.slice(4))} SMS sent` : cap(pretty(f.replace(/^shipment\./, ''))));

const ISO = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;
const cap = (v) => (typeof v === 'string' && /^[a-z]+$/.test(v) ? v[0].toUpperCase() + v.slice(1) : v);
const show = (v) => (v != null && ISO.test(String(v)) ? when(String(v).replace(' ', 'T')) : cap(val(v)));

const get = (changes, field) => changes.find((c) => c.field === field);

// One plain-language line for the entry, plus the changes worth showing under it
function summarize(e) {
  const changes = e.changes || [];
  const awb = get(changes, 'shipment.awb');
  const courier = get(changes, 'shipment.courier');
  const pickup = get(changes, 'shipment.pickup_requested_at');
  const status = get(changes, 'status');

  if (awb && awb.from && !awb.to) {
    return { icon: FiXCircle, tone: 'bad', title: 'Shipment cancelled', detail: [courier?.from, awb.from && `AWB ${awb.from}`].filter(Boolean).join(' · '), skip: /^shipment\./ };
  }
  if (awb && awb.to) {
    return { icon: FiTruck, tone: 'good', title: awb.from ? 'AWB changed' : 'Shipment booked', detail: [courier?.to, `AWB ${awb.to}`].filter(Boolean).join(' · '), skip: /^shipment\./ };
  }
  if (pickup && pickup.to && !pickup.from) {
    const at = get(changes, 'shipment.pickup_scheduled_at')?.to;
    return { icon: FiPackage, tone: 'info', title: 'Pickup requested', detail: at ? `Scheduled ${show(at)}` : '', skip: /^shipment\.pickup/ };
  }
  if (get(changes, 'payment_status')) return { icon: FiCreditCard, tone: 'info', title: e.action, detail: '', skip: null };
  if (status) return { icon: FiCheckCircle, tone: 'info', title: e.action, detail: '', skip: null };
  return { icon: FiEdit3, tone: 'muted', title: e.action, detail: '', skip: null };
}

function Entry({ e }) {
  const [open, setOpen] = useState(false);
  const s = summarize(e);
  const changes = e.changes || [];
  const visible = changes.filter((c) => !NOISY.test(c.field) && !(s.skip && s.skip.test(c.field)));
  const hidden = changes.length - visible.length;
  const Icon = s.icon;

  return (
    <li className={`oact__item is-${s.tone}`}>
      <span className="oact__dot" aria-hidden="true"><Icon /></span>
      <div className="oact__body">
        <div className="oact__head">
          <strong>{s.title}</strong>
          <time dateTime={e.created_at}>{when(e.created_at)}</time>
        </div>
        {s.detail && <p className="oact__detail">{s.detail}</p>}
        {visible.length > 0 && (
          <ul className="oact__changes">
            {visible.map((c) => (
              <li key={c.field}>
                <span>{label(c.field)}</span>
                {c.from != null && c.from !== '' && <><s>{show(c.from)}</s> →</>} <b>{show(c.to)}</b>
              </li>
            ))}
          </ul>
        )}
        <div className="oact__foot">
          <span>by {e.admin_name || 'Unknown'}</span>
          {hidden > 0 && (
            <button type="button" className="oact__more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {open ? 'Hide details' : `Details (${changes.length})`}
            </button>
          )}
        </div>
        {open && (
          <ul className="oact__raw">
            {changes.map((c) => <li key={c.field}>{pretty(c.field)}: {val(c.from)} → {val(c.to)}</li>)}
          </ul>
        )}
      </div>
    </li>
  );
}

// What admins did to this order, oldest first
export default function OrderActivity({ orderId, refreshKey, onError }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(false);
  const bodyId = useId();

  useEffect(() => {
    let live = true;
    adminFetch(`/admin/audit/activity?target=${orderId}&limit=100`)
      // Entries that recorded no field changes carry nothing to show
      .then((r) => live && setRows((r.data || []).filter((e) => e.changes?.length).reverse()))
      .catch((e) => { if (live) { setRows([]); onError?.(e); } });
    return () => { live = false; };
  }, [orderId, refreshKey, onError]);

  useEffect(() => { setOpen(false); }, [orderId]);

  const last = rows?.length ? rows[rows.length - 1] : null;

  return (
    <section className="dcard">
      <h3 className="phist__title">
        <button type="button" className="phist__toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((v) => !v)} disabled={!rows?.length}>
          <span>Activity{rows?.length ? <span className="oact__count">{rows.length}</span> : null}</span>
          {rows?.length ? <FiChevronDown className="phist__chev" aria-hidden="true" /> : null}
        </button>
      </h3>
      {rows === null ? <p className="phist__empty">Loading…</p> : !rows.length ? <p className="phist__empty">No admin changes yet.</p> : (
        <>
          {!open && last && (
            <p className="phist__last">
              Latest: <strong>{summarize(last).title}</strong> · {when(last.created_at)} · by {last.admin_name || 'Unknown'}
            </p>
          )}
          {open && (
            <ol id={bodyId} className="oact phist__body">
              {rows.map((e) => <Entry key={e.id} e={e} />)}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
