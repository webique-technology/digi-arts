'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiArrowLeft, FiCheck, FiMail, FiMessageCircle, FiPhone, FiTrash2 } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { useAdmin } from '@/components/admin/AdminProvider';
import ConfirmModal from '@/components/admin/ConfirmModal';

const TABS = [['all', 'All'], ['unread', 'Unread'], ['read', 'Read']];

const fmtDate = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

// Bare 10-digit numbers are assumed to be Indian mobiles.
const intlDigits = (phone) => {
  const d = String(phone || '').replace(/\D/g, '').replace(/^0+/, '');
  return d.length === 10 ? `91${d}` : d;
};

const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

export default function AdminMessages() {
  const { toast, onError } = useAdmin();
  const [rows, setRows] = useState(null);
  const [tab, setTab] = useState('all');
  const [sel, setSel] = useState(null);
  const [del, setDel] = useState(null);
  const load = useCallback(() => adminFetch('/admin/messages').then((r) => setRows(r.data || [])).catch(onError), [onError]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (m) => {
    setRows((list) => list.map((x) => (x.id === m.id ? { ...x, is_read: !m.is_read } : x)));
    try { await adminFetch(`/admin/messages/${m.id}`, { method: 'PATCH', body: { is_read: m.is_read ? 0 : 1 } }); } catch (e) { onError(e); load(); }
  };
  const remove = async () => {
    try { await adminFetch(`/admin/messages/${del.id}`, { method: 'DELETE' }); toast('Message deleted'); if (sel === del.id) setSel(null); setDel(null); load(); }
    catch (e) { onError(e); }
  };

  const unread = rows ? rows.filter((m) => !m.is_read).length : 0;
  const shown = (rows || []).filter((m) => (tab === 'unread' ? !m.is_read : tab === 'read' ? m.is_read : true));
  const counts = { all: rows?.length, unread, read: rows ? rows.length - unread : undefined };
  const open = (rows || []).find((m) => m.id === sel) || null;
  const tel = open ? intlDigits(open.phone) : '';

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Messages</h1>
          <p className="panel__sub">{rows === null ? 'Loading…' : unread ? `${unread} unread from the contact form` : 'Messages sent from the contact form'}</p>
        </div>
      </div>
      {rows === null ? null : !rows.length ? <div className="panel"><p className="panel__sub">No messages yet.</p></div> : (
        <div className={`inbox${open ? ' has-open' : ''}`}>
          <section className="panel panel--flush inbox__list">
            <div className="inbox__tabs">
              <div className="tabs" role="tablist">
                {TABS.map(([v, l]) => (
                  <button key={v} role="tab" aria-selected={tab === v} className={tab === v ? 'is-active' : ''} onClick={() => setTab(v)}>
                    {l}{counts[v] !== undefined && <span className="tabs__n">{counts[v]}</span>}
                  </button>
                ))}
              </div>
            </div>
            <ul>
              {!shown.length && <li className="inbox__empty">Nothing here.</li>}
              {shown.map((m) => (
                <li key={m.id}>
                  <button className={`inbox__item${m.is_read ? '' : ' is-unread'}${sel === m.id ? ' is-active' : ''}`} onClick={() => setSel(m.id)}>
                    <span className="inbox__av">{initials(m.name)}</span>
                    <span className="inbox__txt">
                      <span className="inbox__row"><strong>{m.name}</strong><small>{fmtDate(m.created_at).split(',')[0]}</small></span>
                      <span className="inbox__snip">{m.message}</span>
                    </span>
                    {!m.is_read && <span className="inbox__dot" aria-label="Unread" />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="panel panel--flush inbox__pane">
            {!open ? <p className="inbox__placeholder"><FiMail aria-hidden="true" />Select a message to read it.</p> : (
              <article>
                <header className="inbox__head">
                  <button className="icb inbox__back" onClick={() => setSel(null)} aria-label="Back to all messages"><FiArrowLeft aria-hidden="true" /></button>
                  <span className="inbox__av inbox__av--lg">{initials(open.name)}</span>
                  <div>
                    <h2>{open.name}</h2>
                    <small>{[open.phone, open.email].filter(Boolean).join(' · ')}</small>
                  </div>
                  <small className="inbox__date">{fmtDate(open.created_at)} · Contact form</small>
                </header>
                <p className="inbox__body">{open.message}</p>
                <div className="inbox__actions">
                  {open.phone && <a className="btn btn--sm btn--wa" href={`https://wa.me/${tel}`} target="_blank" rel="noreferrer"><FiMessageCircle aria-hidden="true" />Reply on WhatsApp</a>}
                  {open.phone && <a className="btn btn--sm btn--outline" href={`tel:+${tel}`}><FiPhone aria-hidden="true" />Call</a>}
                  {open.email && <a className="btn btn--sm btn--outline" href={`mailto:${open.email}`}><FiMail aria-hidden="true" />Email</a>}
                  <span className="inbox__spacer" />
                  <button className="btn btn--sm btn--outline" onClick={() => toggle(open)}><FiCheck aria-hidden="true" />{open.is_read ? 'Mark as unread' : 'Mark as read'}</button>
                  <button className="icb icb--danger" onClick={() => setDel(open)} aria-label={`Delete message from ${open.name}`} title="Delete"><FiTrash2 aria-hidden="true" /></button>
                </div>
              </article>
            )}
          </section>
        </div>
      )}
      <ConfirmModal open={!!del} message={`Delete the message from ${del?.name}?`} onConfirm={remove} onCancel={() => setDel(null)} />
    </div>
  );
}
