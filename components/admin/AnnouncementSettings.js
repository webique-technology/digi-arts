'use client';
import { useEffect, useState } from 'react';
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

  if (!f) return <section id="announcement" className="panel setcard"><p className="setcard__body">Loading…</p></section>;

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
    <section id="announcement" className="panel setcard" aria-labelledby="announcement-title">
      <div className="setcard__head">
        <div>
          <h2 id="announcement-title">Announcement bar</h2>
          <p>The strip at the very top of every store page. Saved changes show within a minute.</p>
        </div>
        <label className="setcard__switch">
          <span className={f.enabled ? 'is-on' : ''}>{f.enabled ? 'Showing' : 'Hidden'}</span>
          <input type="checkbox" role="switch" checked={f.enabled} onChange={set('enabled')} aria-label="Show announcement bar" />
          <i aria-hidden="true" />
        </label>
      </div>

      <form onSubmit={submit} noValidate className="settings__form setcard__body">
        <div className={`field ${errors.message ? 'fielderr' : ''}`}>
          <label htmlFor="ann-message">Message <span className="setcard__req" aria-hidden="true">*</span></label>
          <div className="setcard__count">
            <input id="ann-message" value={f.message} onChange={set('message')} maxLength={MAX} aria-invalid={!!errors.message} aria-describedby={errors.message ? 'ann-message-error' : 'ann-message-hint'} />
            <span aria-hidden="true">{f.message.length} / {MAX}</span>
          </div>
          <Err k="message" />
          <span className="field__hint" id="ann-message-hint">Keep it short so it fits on one line on phones. {f.message.length} of {MAX} characters used.</span>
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

        <div className="settings__actions setcard__actions">
          <button type="button" className="btn btn--outline" disabled={busy || !dirty} onClick={() => { setF(saved); setErrors({}); }}>Discard</button>
          <button className="btn" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </section>
  );
}
