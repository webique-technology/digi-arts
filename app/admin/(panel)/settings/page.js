'use client';
import { useState } from 'react';
import { FiCheck, FiCircle, FiEye, FiEyeOff, FiLock } from 'react-icons/fi';
import { adminFetch, setCsrf } from '@/lib/api';
import { useAdmin } from '@/components/admin/AdminProvider';
import AnnouncementSettings from '@/components/admin/AnnouncementSettings';
import ShippingSettings from '@/components/admin/ShippingSettings';

const MIN = 10;
const MAX = 128;
const EMPTY = { current_password: '', new_password: '', confirm: '' };
const LEVELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

function strength(pw) {
  if (pw.length < MIN) return 0;
  let score = 1;
  if (pw.length >= 14) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  return Math.min(score, 4);
}

function PasswordField({ id, label, value, onChange, error, autoComplete, children }) {
  const [shown, setShown] = useState(false);
  return (
    <div className={`field pwfield ${error ? 'fielderr' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="pwfield__box">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          maxLength={MAX}
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button type="button" className="pwfield__toggle" onClick={() => setShown(!shown)} aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={shown}>
          {shown ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
        </button>
      </div>
      {error && <div className="field__error" id={`${id}-error`} role="alert">{error}</div>}
      {children}
    </div>
  );
}

const Rule = ({ ok, children }) => (
  <li className={ok ? 'is-ok' : ''}>
    {ok ? <FiCheck aria-hidden="true" /> : <FiCircle aria-hidden="true" />}
    {children}
  </li>
);

export default function Settings() {
  const { admin, toast, onError } = useAdmin();
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const set = (k) => (e) => {
    const { value } = e.target;
    setF((s) => ({ ...s, [k]: value }));
    setErrors((er) => (er[k] ? { ...er, [k]: undefined } : er));
    setDone(false);
  };

  const level = strength(f.new_password);
  const longEnough = f.new_password.length >= MIN;
  const different = !!f.new_password && f.new_password !== f.current_password;
  const matches = !!f.confirm && f.confirm === f.new_password;

  async function submit(e) {
    e.preventDefault();
    const er = {};
    if (!f.current_password) er.current_password = 'Enter your current password';
    if (!longEnough) er.new_password = `Use at least ${MIN} characters`;
    else if (!different) er.new_password = 'Choose a password different from your current one';
    if (!f.confirm) er.confirm = 'Type the new password again';
    else if (!matches) er.confirm = 'Passwords do not match';
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    try {
      const r = await adminFetch('/admin/password', { method: 'POST', body: { current_password: f.current_password, new_password: f.new_password } });
      setCsrf(r.data?.csrf_token);
      setF(EMPTY);
      setFormKey((k) => k + 1);
      setDone(true);
      toast('Password updated');
    } catch (err) {
      if (err.status === 422 && err.errors) setErrors(err.errors);
      else onError(err);
    } finally {
      setBusy(false);
    }
  }

  const initials = (admin.name || 'A').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

  return (
    <div className="settings">
      <section className="panel">
        <h1>Settings</h1>
        <div className="settings__account">
          <span className="settings__avatar" aria-hidden="true">{initials}</span>
          <div>
            <strong>{admin.name}</strong>
            {admin.phone && <span>+91 {admin.phone}</span>}
          </div>
        </div>
      </section>

      <AnnouncementSettings />

      <ShippingSettings />

      <section className="panel">
        <div className="settings__head">
          <span className="settings__icon" aria-hidden="true"><FiLock /></span>
          <div>
            <h2>Change password</h2>
            <p>You’ll stay signed in here. Every other device will be signed out.</p>
          </div>
        </div>

        {done && <div className="settings__ok" role="status"><FiCheck aria-hidden="true" /> Password updated. Other devices have been signed out.</div>}

        <form key={formKey} onSubmit={submit} noValidate className="settings__form">
          <PasswordField id="current_password" label="Current password" value={f.current_password} onChange={set('current_password')} error={errors.current_password} autoComplete="current-password" />

          <PasswordField id="new_password" label="New password" value={f.new_password} onChange={set('new_password')} error={errors.new_password} autoComplete="new-password">
            {f.new_password && (
              <div className={`pwmeter pwmeter--${level}`} aria-live="polite">
                <div className="pwmeter__bars" aria-hidden="true">{[1, 2, 3, 4].map((i) => <span key={i} className={i <= level ? 'is-on' : ''} />)}</div>
                <span className="pwmeter__label">{LEVELS[level]}</span>
              </div>
            )}
            <ul className="pwrules">
              <Rule ok={longEnough}>At least {MIN} characters</Rule>
              <Rule ok={different}>Different from your current password</Rule>
              <Rule ok={/\d/.test(f.new_password) && /[A-Za-z]/.test(f.new_password)}>Mix of letters and numbers (recommended)</Rule>
            </ul>
          </PasswordField>

          <PasswordField id="confirm" label="Confirm new password" value={f.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password">
            {!errors.confirm && f.confirm && (
              <span className={`pwmatch ${matches ? 'is-ok' : ''}`}>{matches ? 'Passwords match' : 'Passwords don’t match yet'}</span>
            )}
          </PasswordField>

          <div className="settings__actions">
            <button className="btn" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button>
            {(f.current_password || f.new_password || f.confirm) && !busy && (
              <button type="button" className="btn btn--outline" onClick={() => { setF(EMPTY); setErrors({}); setFormKey((k) => k + 1); }}>Clear</button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
