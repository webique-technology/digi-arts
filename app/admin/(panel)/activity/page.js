'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import useDialogFocus from '@/components/admin/useDialogFocus';
import { FiChevronRight, FiDownload, FiSearch, FiX } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { useAdmin } from '@/components/admin/AdminProvider';
import FilterMenu, { RANGE_OPTIONS } from '@/components/admin/FilterMenu';
import { ChangeList, Pager, day, deviceName, downloadCsv, ipName, pretty, qs, stamp, time, val } from '@/components/admin/audit';

const TABS = [['', 'All'], ['orders', 'Orders'], ['catalog', 'Catalog'], ['content', 'Content'], ['settings', 'Settings'], ['signins', 'Sign-ins']];
const LINKS = { order: (id) => `/admin/orders?open=${id}` };

function ActivityDrawer({ e, onClose }) {
  const ref = useRef(null);
  useDialogFocus(ref);
  useEffect(() => {
    const onKey = (k) => { if (k.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const link = e.target_id && LINKS[e.target_type]?.(e.target_id);
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside ref={ref} className="drawer" role="dialog" aria-modal="true" aria-label={e.action} onClick={(x) => x.stopPropagation()}>
        <header className="drawer__head">
          <div>
            <h2>{!e.success && <span className="adot adot--bad" />}{e.action}</h2>
            <small>{stamp(e.created_at)}</small>
          </div>
          <button className="icb" onClick={onClose} aria-label="Close"><FiX aria-hidden="true" /></button>
        </header>
        <div className="drawer__body">
          <section className="dcard">
            <h3>Details</h3>
            <dl className="dtotals">
              <div><dt>Admin</dt><dd>{e.admin_name || 'Unknown'}</dd></div>
              {e.target_label && <div><dt>Item</dt><dd>{link ? <Link href={link}>{e.target_label}</Link> : e.target_label}{e.target_type ? ` (${e.target_type})` : ''}</dd></div>}
              {e.note && <div><dt>Note</dt><dd>{e.note}</dd></div>}
              {e.ip && <div><dt>IP address</dt><dd>{ipName(e.ip)}</dd></div>}
              {e.user_agent && <div><dt>Device</dt><dd title={e.user_agent}>{deviceName(e.user_agent)}</dd></div>}
            </dl>
          </section>
          {e.changes?.length > 0 && (
            <section className="dcard">
              <h3>Changes</h3>
              <table className="adiff">
                <thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
                <tbody>
                  {e.changes.map((c) => <tr key={c.field}><td>{pretty(c.field)}</td><td>{val(c.from)}</td><td>{val(c.to)}</td></tr>)}
                </tbody>
              </table>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}

export default function AdminActivity() {
  const { onError } = useAdmin();
  const [group, setGroup] = useState('');
  const [admin, setAdmin] = useState('');
  const [range, setRange] = useState('7d');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [st, setSt] = useState({ loading: true, rows: [], meta: {} });
  const [sel, setSel] = useState(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setSt((s) => ({ ...s, loading: true }));
    try {
      const r = await adminFetch(`/admin/audit/activity?${qs({ group, admin, range, q: query, page, limit: 25 })}`);
      setSt({ loading: false, rows: r.data || [], meta: r.meta || {} });
    } catch (e) { onError(e); setSt((s) => ({ ...s, loading: false })); }
  }, [group, admin, range, query, page, onError]);
  useEffect(() => { load(); }, [load]);

  const reset = (fn) => (v) => { fn(v); setPage(1); };
  const close = useCallback(() => setSel(null), []);
  const admins = [{ value: '', label: 'Anyone' }, ...(st.meta.admins || []).map((a) => ({ value: a.id, label: a.name }))];

  const exportCsv = async () => {
    setExporting(true);
    try { await downloadCsv(`/admin/audit/activity.csv?${qs({ group, admin, range, q: query })}`); } catch (e) { onError(e); }
    setExporting(false);
  };

  return (
    <div className="panel">
      <div className="panel__head">
        <div>
          <h1>Activity</h1>
          <p className="panel__sub">Who changed what in the admin panel, and every sign-in.</p>
        </div>
        <button className="btn btn--outline btn--sm" onClick={exportCsv} disabled={exporting}><FiDownload aria-hidden="true" />{exporting ? 'Exporting…' : 'Export CSV'}</button>
      </div>

      <div className="listbar">
        <div className="tabs" role="tablist">
          {TABS.map(([v, l]) => (
            <button key={v} role="tab" aria-selected={group === v} className={group === v ? 'is-active' : ''} onClick={() => reset(setGroup)(v)}>{l}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(q.trim()); }} className="searchbox">
          <FiSearch aria-hidden="true" />
          <input placeholder="Search item or action" aria-label="Search activity" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
      </div>
      <div className="afilters">
        <FilterMenu label="Admin" value={admin} options={admins} onChange={reset(setAdmin)} />
        <FilterMenu label="Date" value={range} defaultValue="7d" options={RANGE_OPTIONS} onChange={reset(setRange)} />
      </div>

      <div className={`table-wrap${st.loading && st.rows.length ? ' is-refreshing' : ''}`} aria-busy={st.loading}>
        <table className="table atable">
          <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Item</th><th><span className="visually-hidden">Open</span></th></tr></thead>
          <tbody>
            {st.loading && !st.rows.length ? <tr><td colSpan={5}>Loading…</td></tr> : !st.rows.length ? <tr><td colSpan={5}>No activity matches these filters.</td></tr>
              : st.rows.map((e) => (
                <tr key={e.id} className={`is-clickable${sel?.id === e.id ? ' is-selected' : ''}`} onClick={() => setSel(e)}>
                  <td>{day(e.created_at)}<br /><small>{time(e.created_at)}</small></td>
                  <td className={e.admin_name ? '' : 'amuted'}>{e.admin_name || 'Unknown'}</td>
                  <td>
                    {!e.success && <span className="adot adot--bad" />}{e.action}
                    {e.note && !e.changes?.length && <><br /><small>{e.note}</small></>}
                    {e.changes?.length > 0 && !/^(Created|Deleted) /.test(e.action) && <><br /><small className="achanges"><ChangeList changes={e.changes} max={2} /></small></>}
                  </td>
                  <td>{e.target_label ? (e.target_type === 'order' ? <code className="amono">{e.target_label}</code> : e.target_label) : <span className="amuted">{e.ip ? ipName(e.ip) : '—'}</span>}</td>
                  <td className="table__go"><button className="icb" onClick={(x) => { x.stopPropagation(); setSel(e); }} aria-label="View details"><FiChevronRight aria-hidden="true" /></button></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Pager meta={st.meta} page={page} setPage={setPage} noun="entries" />

      {sel && <ActivityDrawer e={sel} onClose={close} />}
    </div>
  );
}
