'use client';
import { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/api';
import { ChangeList, stamp } from './audit';

// What admins did to this order, oldest first
export default function OrderActivity({ orderId, refreshKey, onError }) {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    let live = true;
    adminFetch(`/admin/audit/activity?target=${orderId}&limit=100`)
      .then((r) => live && setRows((r.data || []).slice().reverse()))
      .catch((e) => { if (live) { setRows([]); onError?.(e); } });
    return () => { live = false; };
  }, [orderId, refreshKey, onError]);

  return (
    <section className="dcard">
      <h3>Activity</h3>
      {rows === null ? <p className="phist__empty">Loading…</p> : !rows.length ? <p className="phist__empty">No admin changes yet.</p> : (
        <ol className="phist">
          {rows.map((e) => (
            <li key={e.id} className="phist__item">
              <div className="phist__head"><strong>{e.action}</strong><time dateTime={e.created_at}>{stamp(e.created_at)}</time></div>
              <div className="phist__meta"><span className="phist__src">{e.admin_name || 'Unknown'}</span><ChangeList changes={e.changes} /></div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
