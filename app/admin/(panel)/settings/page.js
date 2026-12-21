'use client';
import { useEffect, useRef, useState } from 'react';
import { FiCheck, FiCircle, FiEye, FiEyeOff } from 'react-icons/fi';
import { adminFetch, setCsrf } from '@/lib/api';
import { useAdmin } from '@/components/admin/AdminProvider';
import AnnouncementSettings from '@/components/admin/AnnouncementSettings';
import ShippingSettings from '@/components/admin/ShippingSettings';

const MIN = 10;
const MAX = 128;
const EMPTY = { current_password: '', new_password: '', confirm: '' };
const LEVELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
const SECTIONS = [
  ['account', 'Account'],
  ['announcement', 'Announcement bar'],
  ['delivery', 'Delivery charges'],
  ['password', 'Password'],
];

function useActiveSection() {
  const [active, setActive] = useState(SECTIONS[0][0]);
  const locked = useRef(false);
  useEffect(() => {
    const els = SECTIONS.map(([id]) => document.getElementById(id)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => {
        if (locked.current) return;
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: '-90px 0px -55% 0px' }
    );
    // The last card can't scroll to the top, so reaching the bottom selects it
    const onScroll = () => {
      if (locked.current) return;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) setActive(SECTIONS[SECTIONS.length - 1][0]);
    };
    // A menu click owns the highlight until its smooth scroll finishes
    const unlock = () => { locked.current = false; };
    els.forEach((el) => io.observe(el));
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scrollend', unlock);
    return () => { io.disconnect(); window.removeEventListener('scroll', onScroll); window.removeEventListener('scrollend', unlock); };
  }, []);
  const choose = (id) => {
    locked.current = true;
    setTimeout(() => { locked.current = false; }, 2000);
    setActive(id);
  };
  return [active, choose];
}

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

  const [active, setActive] = useActiveSection();

  return (
    <div className="setpage">
      <h1 className="visually-hidden">Settings</h1>
      <nav className="setpage__nav" aria-label="Settings sections">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className={active === id ? 'is-on' : ''} aria-current={active === id ? 'true' : undefined} onClick={() => setActive(id)}>
            {label}
          </a>
        ))}
      </nav>

      <div className="setpage__cards">
        <section id="account" className="panel setcard" aria-labelledby="account-title">
          <div className="setcard__head">
            <div><h2 id="account-title">Account</h2></div>
          </div>
          <dl className="setcard__body setcard__facts">
            <div><dt>Name</dt><dd>{admin.name || '—'}</dd></div>
            <div><dt>Email</dt><dd className={admin.email ? '' : 'is-empty'}>{admin.email || 'Not added'}</dd></div>
            <div><dt>Mobile</dt><dd className={admin.phone ? '' : 'is-empty'}>{admin.phone ? `+91 ${admin.phone}` : 'Not added'}</dd></div>
          </dl>
        </section>

        <AnnouncementSettings />

        <ShippingSettings />

        <section id="password" className="panel setcard" aria-labelledby="password-title">
          <div className="setcard__head">
            <div>
              <h2 id="password-title">Change password</h2>
              <p>You’ll stay signed in here. Every other device will be signed out.</p>
            </div>
          </div>

          <div className="setcard__body">
            {done && <div className="settings__ok" role="status"><FiCheck aria-hidden="true" /> Password updated. Other devices have been signed out.</div>}

            <form key={formKey} onSubmit={submit} noValidate className="settings__form">
              <PasswordField id="current_password" label="Current password" value={f.current_password} onChange={set('current_password')} error={errors.current_password} autoComplete="current-password" />

              <div className="annset__row setcard__pwrow">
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
              </div>

              <div className="settings__actions setcard__actions--start">
                <button className="btn btn--ink" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button>
                {(f.current_password || f.new_password || f.confirm) && !busy && (
                  <button type="button" className="btn btn--outline" onClick={() => { setF(EMPTY); setErrors({}); setFormKey((k) => k + 1); }}>Clear</button>
                )}
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
