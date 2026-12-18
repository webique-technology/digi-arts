'use client';
import { apiUrl } from '@/lib/api';

export const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
export const time = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
export const stamp = (d) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

export const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== '' && v != null) p.set(k, v); });
  return p.toString();
};

export async function downloadCsv(path) {
  const res = await fetch(apiUrl(path), { credentials: 'include' });
  if (!res.ok) throw new Error('Could not export. Try again.');
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')?.[1] || 'export.csv';
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Pager({ meta, page, setPage, noun }) {
  const total = Number(meta.total) || 0;
  if (!total) return null;
  const from = (page - 1) * meta.limit + 1;
  const to = Math.min(total, page * meta.limit);
  return (
    <div className="pager">
      <span>Showing {from}–{to} of {total} {noun}</span>
      {Number(meta.pages) > 1 && (
        <div className="pager__btns">
          <button className="btn btn--sm btn--outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {meta.pages}</span>
          <button className="btn btn--sm btn--outline" disabled={page >= meta.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

export const pretty = (field) => field.replace(/\./g, ' · ').replace(/_/g, ' ');
export const val = (v) => (v == null || v === '' ? '—' : String(v));

export function ChangeList({ changes, max }) {
  if (!changes?.length) return null;
  const shown = max ? changes.slice(0, max) : changes;
  return (
    <>
      {shown.map((c) => <span key={c.field} className="achange">{pretty(c.field)} {val(c.from)} → {val(c.to)}</span>)}
      {max && changes.length > max && <span className="achange">+{changes.length - max} more</span>}
    </>
  );
}

export const deviceName = (ua = '') => {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /curl|node|undici/i.test(ua) ? 'Script' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS'
    : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
};

export const ipName = (ip = '') => {
  const v = String(ip).replace(/^::ffff:/, '');
  return v === '::1' || v === '127.0.0.1' ? 'This computer (localhost)' : v;
};
