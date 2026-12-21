'use client';
import { useEffect, useState } from 'react';
import { FiEdit2, FiImage, FiPrinter, FiRefreshCw, FiTruck, FiX } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { formatDeliveryDate } from '@/lib/delivery';
import ShipmentTimeline from '@/components/ShipmentTimeline';
import ConfirmModal from '@/components/admin/ConfirmModal';
import { PRINT_DOCS, openPrintDoc } from '@/components/admin/printDoc';

const fmtChecked = (d) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const PKG_KEY = 'admin-ship-package';
const DEFAULT_PKG = { weight: '0.5', length: '20', breadth: '15', height: '10' };
const PKG_FIELDS = [['weight', 'Weight (kg)', '0.05'], ['length', 'L (cm)', '1'], ['breadth', 'B (cm)', '1'], ['height', 'H (cm)', '1']];

const loadPkg = () => {
  try { return { ...DEFAULT_PKG, ...JSON.parse(localStorage.getItem(PKG_KEY) || '{}') }; } catch { return DEFAULT_PKG; }
};

// Why an order can't be booked yet, or null
const shipBlock = (order) => {
  if (order.status === 'cancelled') return 'Cancelled orders cannot be shipped.';
  if (order.payment_status === 'pending') return 'Waiting for payment before shipping.';
  if (order.payment_method === 'phonepe' && order.payment_status !== 'paid') return 'Only paid PhonePe orders can be shipped.';
  return null;
};

function CourierPicker({ order, onBooked, toast, onError }) {
  const [pkg, setPkg] = useState(DEFAULT_PKG);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState('');

  useEffect(() => { setPkg(order.shipment?.package?.weight ? { ...DEFAULT_PKG, ...Object.fromEntries(Object.entries(order.shipment.package).map(([k, v]) => [k, String(v)])) } : loadPkg()); }, [order.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = new URLSearchParams(pkg).toString();

  const findCouriers = async (e) => {
    e?.preventDefault();
    setBusy('find'); setErrors({}); setResult(null); setSelected(null);
    try {
      const r = await adminFetch(`/admin/orders/${order.id}/couriers?${query}`);
      setResult(r.data);
      const pick = r.data.couriers.find((c) => c.recommended) || r.data.couriers[0];
      setSelected(pick?.id ?? null);
      try { localStorage.setItem(PKG_KEY, JSON.stringify(pkg)); } catch {}
    } catch (err) {
      if (err.status === 422 && err.errors) setErrors(err.errors);
      onError(err);
    } finally { setBusy(''); }
  };

  const book = async () => {
    setBusy('book');
    try {
      const r = await adminFetch(`/admin/orders/${order.id}/ship`, { method: 'POST', body: { courier_id: selected, ...pkg } });
      onBooked(r.data);
      toast(r.message || 'Shipment booked');
    } catch (err) { onError(err); } finally { setBusy(''); }
  };

  const cod = order.payment_method === 'cod';
  const couriers = result?.couriers || [];
  const chosen = couriers.find((c) => c.id === selected);
  const fastest = couriers.reduce((best, c) => (c.days && (!best || c.days < best.days) ? c : best), null);

  return (
    <div className="srpick">
      <form className="srpick__pkg" onSubmit={findCouriers}>
        {PKG_FIELDS.map(([k, label, step]) => (
          <label key={k} className={errors[k] ? 'is-invalid' : ''}>
            <span>{label}</span>
            <input type="number" min={step} step={step} inputMode="decimal" value={pkg[k]} onChange={(e) => setPkg((p) => ({ ...p, [k]: e.target.value }))} title={errors[k] || undefined} />
          </label>
        ))}
        <button className="btn btn--sm btn--outline" disabled={busy === 'find'}>{busy === 'find' ? 'Checking…' : couriers.length ? 'Recheck couriers' : 'Check couriers'}</button>
      </form>

      {result && (
        couriers.length ? (
          <>
            <p className="shiphint">From {result.pickup.name} ({result.pickup.pincode}) to {order.pincode} · {cod ? 'Cash on delivery' : 'Prepaid'} · cheapest first</p>
            <ul className="srpick__list" role="radiogroup" aria-label="Couriers">
              {couriers.map((c) => (
                <li key={c.id}>
                  <label className={selected === c.id ? 'is-selected' : ''}>
                    <input type="radio" name={`courier-${order.id}`} checked={selected === c.id} onChange={() => setSelected(c.id)} disabled={cod && !c.cod} />
                    <span className="srpick__name">
                      {c.name}
                      {c.recommended && <em className="srpick__tag">Recommended</em>}
                      {fastest?.id === c.id && <em className="srpick__tag srpick__tag--fast">Fastest</em>}
                    </span>
                    <span className="srpick__eta">{c.etd ? formatDeliveryDate(c.etd) : '—'}{c.days ? ` · ${c.days}d` : ''}</span>
                    <span className="srpick__rating">{c.rating ? `★ ${c.rating.toFixed(1)}` : ''}</span>
                    <strong className="srpick__rate">₹{c.rate?.toFixed(2)}</strong>
                  </label>
                </li>
              ))}
            </ul>
            <button className="btn btn--sm" onClick={book} disabled={!chosen || busy === 'book'}>
              <FiTruck aria-hidden="true" /> {busy === 'book' ? 'Booking…' : chosen ? `Book with ${chosen.name} · ₹${chosen.rate?.toFixed(2)}` : 'Choose a courier'}
            </button>
            <p className="shiphint">Booking creates the order in Shiprocket, assigns the AWB, charges your Shiprocket wallet and marks this order shipped.</p>
          </>
        ) : <p className="shiptrack__empty">No courier delivers to {order.pincode} for this package{cod ? ' with cash on delivery' : ''}.</p>
      )}
    </div>
  );
}

function ManualAwb({ order, shipment, onUpdated, onError, toast, onDone }) {
  const [awb, setAwb] = useState(shipment?.awb || '');
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    const value = awb.replace(/\s+/g, '');
    if (value === (shipment?.awb || '')) return onDone();
    setBusy(true);
    try {
      const r = await adminFetch(`/admin/orders/${order.id}/shipment`, { method: 'PUT', body: { awb: value } });
      onUpdated(r.data);
      if (r.meta?.tracking_error) toast(r.meta.tracking_error, 'error'); else if (r.message) toast(r.message);
      onDone();
    } catch (err) { onError(err); } finally { setBusy(false); }
  };
  return (
    <form className="shipform" onSubmit={save}>
      <input value={awb} onChange={(e) => setAwb(e.target.value)} placeholder="Shree Tirupati AWB number" aria-label="AWB number" inputMode="numeric" autoComplete="off" />
      <button className="btn btn--sm" disabled={busy}>{busy ? 'Saving…' : 'Save AWB'}</button>
      <button type="button" className="btn btn--sm btn--outline" onClick={onDone}>Cancel</button>
    </form>
  );
}

export default function ShipmentCard({ order, onUpdated, toast, onError }) {
  const s = order.shipment || {};
  const viaShiprocket = s.provider === 'shiprocket';
  const shipment = s.awb ? s : null;
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState('');
  const [proofs, setProofs] = useState({});
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => { setManual(false); setProofs({}); }, [order.id, s.awb]);

  if (order.status === 'cancelled' && !shipment) return null;

  const run = async (kind, path, options) => {
    setBusy(kind);
    try {
      const r = await adminFetch(path, options);
      if (r.data?.id) onUpdated(r.data);
      if (r.meta?.tracking_error) toast(r.meta.tracking_error, 'error'); else if (r.message) toast(r.message);
      return r;
    } catch (e) { onError(e); return null; } finally { setBusy(''); }
  };

  const print = async (doc) => {
    setBusy(doc);
    try { await openPrintDoc(`/admin/orders/${order.id}/shipment/print/${doc}`); } catch (e) { onError(e); } finally { setBusy(''); }
  };

  const showProof = async (imageId) => {
    setProofs((p) => ({ ...p, [imageId]: 'loading' }));
    try {
      const r = await adminFetch(`/admin/orders/${order.id}/tracking/proof?image_id=${encodeURIComponent(imageId)}`);
      setProofs((p) => ({ ...p, [imageId]: r.data.src }));
    } catch (e) { onError(e); setProofs((p) => ({ ...p, [imageId]: undefined })); }
  };

  const tracking = shipment?.tracking?.checked_at ? shipment.tracking : null;
  const blocked = shipBlock(order);
  const pendingSr = viaShiprocket && !s.awb && s.sr_order_id;

  return (
    <section className="dcard">
      <h3>Shipment{shipment ? ` · ${shipment.courier || 'Courier'}` : ''}</h3>

      {!shipment && (
        manual ? (
          <ManualAwb order={order} shipment={null} onUpdated={onUpdated} onError={onError} toast={toast} onDone={() => setManual(false)} />
        ) : blocked ? (
          <p className="shiphint">{blocked}</p>
        ) : (
          <>
            {pendingSr && (
              <p className="shiphint">Shiprocket order #{s.sr_order_id} is created but has no AWB yet. Pick a courier to assign one, or cancel it.</p>
            )}
            <CourierPicker order={order} onBooked={onUpdated} toast={toast} onError={onError} />
            <div className="srpick__more">
              {pendingSr
                ? <button className="btn-link" onClick={() => setConfirmCancel(true)}>Cancel Shiprocket order</button>
                : <button className="btn-link" onClick={() => setManual(true)}>Shipped another way? Enter a Shree Tirupati AWB</button>}
            </div>
          </>
        )
      )}

      {shipment && (
        <>
          {manual && !viaShiprocket ? (
            <ManualAwb order={order} shipment={shipment} onUpdated={onUpdated} onError={onError} toast={toast} onDone={() => setManual(false)} />
          ) : (
            <div className="shiphead">
              <p>AWB <code>{shipment.awb}</code>{viaShiprocket && <small> · via Shiprocket</small>}</p>
              {!viaShiprocket && <button className="icb" onClick={() => setManual(true)} aria-label="Change AWB"><FiEdit2 aria-hidden="true" /></button>}
              <button className="icb" onClick={() => run('refresh', `/admin/orders/${order.id}/tracking`, { method: 'POST' })} disabled={busy === 'refresh'} aria-label="Refresh tracking" title="Refresh tracking">
                <FiRefreshCw aria-hidden="true" className={busy === 'refresh' ? 'is-spinning' : ''} />
              </button>
            </div>
          )}

          {viaShiprocket && (
            <div className="srmeta">
              {shipment.etd && !tracking?.etd && order.status !== 'delivered' && <p>Expected delivery: <strong>{formatDeliveryDate(shipment.etd)}</strong></p>}
              {shipment.pickup_scheduled_at && <p>Pickup: {shipment.pickup_scheduled_at}{shipment.pickup_requested_at ? ' (requested)' : ''}</p>}
              {order.status !== 'cancelled' && (
                <div className="srmeta__print" role="group" aria-label="Print documents">
                  <span><FiPrinter aria-hidden="true" /> Print</span>
                  {PRINT_DOCS.map(([doc, label]) => (
                    <button key={doc} className="btn btn--sm btn--outline" onClick={() => print(doc)} disabled={busy === doc}>{busy === doc ? 'Preparing…' : label}</button>
                  ))}
                </div>
              )}
              <div className="srmeta__actions">
                {!shipment.pickup_requested_at && order.status === 'shipped' && (
                  <button className="btn btn--sm btn--outline" onClick={() => run('pickup', `/admin/orders/${order.id}/shipment/pickup`, { method: 'POST' })} disabled={busy === 'pickup'}>
                    <FiTruck aria-hidden="true" /> {busy === 'pickup' ? 'Requesting…' : 'Request pickup'}
                  </button>
                )}
                {order.status !== 'delivered' && (
                  <button className="btn btn--sm btn--outline btn--danger-outline" onClick={() => setConfirmCancel(true)}><FiX aria-hidden="true" /> Cancel shipment</button>
                )}
              </div>
            </div>
          )}

          {tracking ? (
            <>
              <ShipmentTimeline
                tracking={tracking}
                renderExtra={(e) => e.image_id && (
                  proofs[e.image_id] && proofs[e.image_id] !== 'loading'
                    ? <a href={proofs[e.image_id]} target="_blank" rel="noreferrer"><img className="shiptrack__proof" src={proofs[e.image_id]} alt={`Proof for ${e.description}`} /></a>
                    : <button className="btn btn--sm btn--outline shiptrack__proofbtn" onClick={() => showProof(e.image_id)} disabled={proofs[e.image_id] === 'loading'}>
                        <FiImage aria-hidden="true" />{proofs[e.image_id] === 'loading' ? 'Loading…' : 'Delivery proof'}
                      </button>
                )}
              />
              <small className="shiptrack__checked">Checked {fmtChecked(tracking.checked_at)}</small>
            </>
          ) : <p className="shiptrack__empty">No tracking fetched yet. Use refresh to check with the courier.</p>}
        </>
      )}

      <ConfirmModal
        open={confirmCancel}
        title="Cancel the Shiprocket shipment?"
        message="This cancels the order in Shiprocket and returns the freight to your wallet. A shipped order goes back to confirmed so you can book again."
        confirmText="Cancel shipment"
        cancelText="Keep it"
        busy={busy === 'cancel'}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={async () => {
          await run('cancel', `/admin/orders/${order.id}/shipment/cancel`, { method: 'POST' });
          setConfirmCancel(false);
        }}
      />
    </section>
  );
}
