'use client';
import { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/api';
import { useAdmin } from '@/components/admin/AdminProvider';

const MODES = [
  { value: 'free_above', label: 'Free above an order amount', hint: 'Charge a flat fee on smaller orders' },
  { value: 'free', label: 'Free on all orders', hint: 'No delivery charge at all' },
  { value: 'flat', label: 'Flat charge on all orders', hint: 'Same fee whatever the order total' },
];

const rupee = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export default function ShippingSettings() {
  const { toast, onError } = useAdmin();
  const [f, setF] = useState(null);
  const [saved, setSaved] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminFetch('/admin/settings/shipping')
      .then((r) => { setF(r.data); setSaved(r.data); })
      .catch(onError);
  }, [onError]);

  if (!f) return <section id="delivery" className="panel setcard"><p className="setcard__body">Loading…</p></section>;

  const set = (k) => (e) => {
    setF((s) => ({ ...s, [k]: e.target.value }));
    setErrors((er) => (er[k] ? { ...er, [k]: undefined } : er));
  };
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await adminFetch('/admin/settings/shipping', { method: 'PUT', body: f });
      setF(r.data); setSaved(r.data); setErrors({});
      toast('Delivery charges saved');
    } catch (err) {
      if (err.status === 422 && err.errors) setErrors(err.errors);
      else onError(err);
    } finally {
      setBusy(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <div className="field__error" id={`ship-${k}-error`} role="alert">{errors[k]}</div> : null);

  const summary =
    f.mode === 'free' ? 'Every order ships free.'
      : f.mode === 'flat' ? `Every order pays ${rupee(f.flat_rate)} for delivery.`
        : `Orders under ${rupee(f.free_above)} pay ${rupee(f.flat_rate)}; ${rupee(f.free_above)} and above ship free.`;

  return (
    <section id="delivery" className="panel setcard" aria-labelledby="delivery-title">
      <div className="setcard__head">
        <div>
          <h2 id="delivery-title">Delivery charges</h2>
          <p>Used in the cart, at checkout and when an order is placed. Saved changes show within a minute.</p>
        </div>
      </div>

      <form onSubmit={submit} noValidate className="settings__form setcard__body">
        <fieldset className="shipset__modes" aria-describedby={errors.mode ? 'ship-mode-error' : undefined}>
          <legend>How should delivery be charged?</legend>
          {MODES.map((m) => (
            <label key={m.value} className={`shipset__mode ${f.mode === m.value ? 'is-on' : ''}`}>
              <input type="radio" name="ship-mode" value={m.value} checked={f.mode === m.value} onChange={set('mode')} />
              <span>
                <strong>{m.label}</strong>
                <small>{m.hint}</small>
              </span>
            </label>
          ))}
          <Err k="mode" />
        </fieldset>

        {f.mode !== 'free' && (
          <div className="annset__row">
            <div className={`field ${errors.flat_rate ? 'fielderr' : ''}`}>
              <label htmlFor="ship-flat">Delivery charge (₹)</label>
              <input id="ship-flat" type="number" inputMode="decimal" min="1" step="1" value={f.flat_rate} onChange={set('flat_rate')} aria-invalid={!!errors.flat_rate} aria-describedby={errors.flat_rate ? 'ship-flat_rate-error' : undefined} />
              <Err k="flat_rate" />
            </div>
            {f.mode === 'free_above' && (
              <div className={`field ${errors.free_above ? 'fielderr' : ''}`}>
                <label htmlFor="ship-free-above">Free delivery from (₹)</label>
                <input id="ship-free-above" type="number" inputMode="decimal" min="1" step="1" value={f.free_above} onChange={set('free_above')} aria-invalid={!!errors.free_above} aria-describedby={errors.free_above ? 'ship-free_above-error' : 'ship-free-hint'} />
                {errors.free_above ? <Err k="free_above" /> : <span className="field__hint" id="ship-free-hint">Order subtotal before coupons</span>}
              </div>
            )}
          </div>
        )}

        <p className="shipset__summary" aria-live="polite">{summary}</p>

        <div className="settings__actions setcard__actions">
          <button type="button" className="btn btn--outline" disabled={busy || !dirty} onClick={() => { setF(saved); setErrors({}); }}>Discard</button>
          <button className="btn" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </section>
  );
}
