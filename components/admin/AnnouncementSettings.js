'use client';
import { useEffect, useState } from 'react';
import { FiVolume2 } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { useAdmin } from '@/components/admin/AdminProvider';

const MAX = 120;

export default function AnnouncementSettings() {
  const { toast, onError } = useAdmin();
  const [f, setF] = useState(null);
  const [saved, setSaved] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminFetch('/admin/settings/announcement')
      .then((r) => { setF(r.data); setSaved(r.data); })
      .catch(onError);
  }, [onError]);

  if (!f) return <section className="panel"><p>Loading…</p></section>;

  const set = (k) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setF((s) => ({ ...s, [k]: value }));
    setErrors((er) => (er[k] ? { ...er, [k]: undefined } : er));
  };
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await adminFetch('/admin/settings/announcement', { method: 'PUT', body: f });
      setF(r.data); setSaved(r.data); setErrors({});
      toast('Announcement saved');
    } catch (err) {
      if (err.status === 422 && err.errors) setErrors(err.errors);
      else onError(err);
    } finally {
      setBusy(false);
    }
  }

  const Err = ({ k }) => (errors[k] ? <div className="field__error" id={`ann-${k}-error`} role="alert">{errors[k]}</div> : null);

  return (
    <section className="panel">
      <div className="settings__head annset__head">
        <span className="settings__icon" aria-hidden="true"><FiVolume2 /></span>
        <div>
          <h2>Announcement bar</h2>
          <p>The strip at the top of every shop page. Saved changes show within a minute.</p>
        </div>
        <label className="annset__switch">
          <input type="checkbox" role="switch" checked={f.enabled} onChange={set('enabled')} />
          <span aria-hidden="true" />
          Show bar
        </label>
      </div>

      <form onSubmit={submit} noValidate className="settings__form">
        <div className={`field ${errors.message ? 'fielderr' : ''}`}>
          <label htmlFor="ann-message">Message</label>
          <input id="ann-message" value={f.message} onChange={set('message')} maxLength={MAX} aria-invalid={!!errors.message} aria-describedby={errors.message ? 'ann-message-error' : 'ann-message-hint'} />
          <Err k="message" />
          <span className="field__hint annset__count" id="ann-message-hint"><span>Keep it short so it fits on one line on phones.</span><span>{f.message.length} / {MAX}</span></span>
        </div>

        <div className="annset__row">
          <div className={`field ${errors.link ? 'fielderr' : ''}`}>
            <label htmlFor="ann-link">Link <small>(optional)</small></label>
            <input id="ann-link" value={f.link} onChange={set('link')} maxLength={300} placeholder="/products?category=diwali" aria-invalid={!!errors.link} aria-describedby={errors.link ? 'ann-link-error' : 'ann-link-hint'} />
            {errors.link ? <Err k="link" /> : <span className="field__hint" id="ann-link-hint">A shop page like /products, or a full https:// link</span>}
          </div>
          <div className={`field ${errors.link_text ? 'fielderr' : ''}`}>
            <label htmlFor="ann-link-text">Link text</label>
            <input id="ann-link-text" value={f.link_text} onChange={set('link_text')} maxLength={30} placeholder="Shop now" aria-invalid={!!errors.link_text} aria-describedby={errors.link_text ? 'ann-link_text-error' : undefined} />
            <Err k="link_text" />
          </div>
        </div>

        <div className="field">
          <span className="annset__label">Preview</span>
          <div className="annset__preview">
            {f.enabled && f.message.trim() ? (
              <div className="announcement">
                <span>{f.message}</span>
                {f.link.trim() && <span className="announcement__link">{f.link_text.trim() || 'Shop now'} →</span>}
              </div>
            ) : <p>The bar is hidden.</p>}
          </div>
        </div>

        <div className="settings__actions">
          <button className="btn" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save'}</button>
          {dirty && !busy && <button type="button" className="btn btn--outline" onClick={() => { setF(saved); setErrors({}); }}>Discard</button>}
        </div>
      </form>
    </section>
  );
}
