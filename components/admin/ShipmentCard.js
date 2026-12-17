'use client';
import { useEffect, useState } from 'react';
import { FiEdit2, FiImage, FiRefreshCw } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import ShipmentTimeline from '@/components/ShipmentTimeline';

const fmtChecked = (d) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function ShipmentCard({ order, onUpdated, toast, onError }) {
  const shipment = order.shipment?.awb ? order.shipment : null;
  const [awb, setAwb] = useState(shipment?.awb || '');
  const [editing, setEditing] = useState(!shipment);
  const [busy, setBusy] = useState('');
  const [proofs, setProofs] = useState({});

  useEffect(() => {
    setAwb(order.shipment?.awb || '');
    setEditing(!order.shipment?.awb);
    setProofs({});
  }, [order.id, order.shipment?.awb]);

  if (order.status === 'cancelled' && !shipment) return null;

  const run = async (kind, path, options) => {
    setBusy(kind);
    try {
      const r = await adminFetch(path, options);
      onUpdated(r.data);
      if (r.meta?.tracking_error) toast(r.meta.tracking_error, 'error');
      else if (r.message) toast(r.message);
      return r;
    } catch (e) { onError(e); return null; } finally { setBusy(''); }
  };

  const save = async (e) => {
    e.preventDefault();
    const value = awb.replace(/\s+/g, '');
    if (value === (shipment?.awb || '')) { setEditing(!value); return; }
    if (await run('save', `/admin/orders/${order.id}/shipment`, { method: 'PUT', body: { awb: value } })) setEditing(!value);
  };

  const showProof = async (imageId) => {
    setProofs((p) => ({ ...p, [imageId]: 'loading' }));
    try {
      const r = await adminFetch(`/admin/orders/${order.id}/tracking/proof?image_id=${encodeURIComponent(imageId)}`);
      setProofs((p) => ({ ...p, [imageId]: r.data.src }));
    } catch (e) { onError(e); setProofs((p) => ({ ...p, [imageId]: undefined })); }
  };

  const tracking = shipment?.tracking?.checked_at ? shipment.tracking : null;

  return (
    <section className="dcard">
      <h3>Shipment · {shipment?.courier || 'Shree Tirupati Courier'}</h3>
      {editing ? (
        <form className="shipform" onSubmit={save}>
          <input
            value={awb}
            onChange={(e) => setAwb(e.target.value)}
            placeholder="AWB number"
            aria-label="AWB number"
            inputMode="numeric"
            autoComplete="off"
            disabled={order.status === 'cancelled'}
          />
          <button className="btn btn--sm" disabled={busy === 'save' || !awb.trim()}>{busy === 'save' ? 'Saving…' : 'Save AWB'}</button>
          {shipment && <button type="button" className="btn btn--sm btn--outline" onClick={() => { setAwb(shipment.awb); setEditing(false); }}>Cancel</button>}
        </form>
      ) : (
        <div className="shiphead">
          <p>AWB <code>{shipment.awb}</code></p>
          <button className="icb" onClick={() => setEditing(true)} aria-label="Change AWB"><FiEdit2 aria-hidden="true" /></button>
          <button className="icb" onClick={() => run('refresh', `/admin/orders/${order.id}/tracking`, { method: 'POST' })} disabled={busy === 'refresh'} aria-label="Refresh tracking">
            <FiRefreshCw aria-hidden="true" className={busy === 'refresh' ? 'is-spinning' : ''} />
          </button>
        </div>
      )}
      {!shipment && order.status !== 'cancelled' && (
        <p className="shiphint">Saving the AWB marks the order shipped. Tracking then updates automatically, and the order is marked delivered when the courier confirms it.</p>
      )}
      {editing && shipment && (
        <p className="shiphint">Clear the field and save to remove the AWB.</p>
      )}
      {shipment && (
        tracking ? (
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
        ) : <p className="shiptrack__empty">No tracking fetched yet. Use refresh to check with the courier.</p>
      )}
    </section>
  );
}
