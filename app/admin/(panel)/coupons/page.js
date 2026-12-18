'use client';
import { useCallback, useEffect, useState } from 'react';
import { FiCopy, FiEdit2, FiTrash2 } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { formatPrice } from '@/lib/utils';
import { useAdmin } from '@/components/admin/AdminProvider';
import ConfirmModal from '@/components/admin/ConfirmModal';
import FormField from '@/components/FormField';

const BLANK = { code: '', type: 'percent', value: '', min_order: '', max_discount: '', usage_limit: '', expires_at: '', status: '1' };

export default function AdminCoupons() {
  const { toast, onError } = useAdmin();
  const [rows, setRows] = useState(null);
  const [f, setF] = useState(BLANK);
  const [editId, setEditId] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);
  const set = (k) => (e) => { setF((s) => ({ ...s, [k]: e.target.value })); setErrors((er) => ({ ...er, [k]: undefined })); };

  const load = useCallback(() => adminFetch('/admin/coupons').then((r) => setRows(r.data || [])).catch(onError), [onError]);
  useEffect(() => { load(); }, [load]);

  const edit = (c) => {
    setEditId(c.id); setErrors({});
    setF({ code: c.code, type: c.type, value: String(c.value), min_order: c.min_order ? String(c.min_order) : '', max_discount: c.max_discount != null ? String(c.max_discount) : '',
      usage_limit: c.usage_limit != null ? String(c.usage_limit) : '', expires_at: c.expires_at || '', status: String(c.status) });
    document.getElementById('cp-code')?.focus();
  };
  const reset = () => { setEditId(null); setF(BLANK); setErrors({}); };

  async function save(e) {
    e.preventDefault(); setBusy(true); setErrors({});
    try {
      const body = { ...f, code: f.code.trim().toUpperCase() };
      if (editId) await adminFetch(`/admin/coupons/${editId}`, { method: 'PUT', body });
      else await adminFetch('/admin/coupons', { method: 'POST', body });
      toast(editId ? 'Coupon updated' : 'Coupon created'); reset(); load();
    } catch (err) { if (err.status === 422 && err.errors) setErrors(err.errors); else onError(err); } finally { setBusy(false); }
  }
  const toggle = async (c) => {
    setRows((list) => list.map((x) => (x.id === c.id ? { ...x, status: c.status ? 0 : 1 } : x)));
    try { await adminFetch(`/admin/coupons/${c.id}`, { method: 'PATCH', body: { status: c.status ? 0 : 1 } }); } catch (e) { onError(e); load(); }
  };
  const copy = async (code) => { try { await navigator.clipboard.writeText(code); toast(`Copied ${code}`); } catch (e) { onError(e); } };
  const remove = async () => { try { await adminFetch(`/admin/coupons/${del.id}`, { method: 'DELETE' }); toast('Coupon deleted'); setDel(null); load(); } catch (e) { onError(e); } };

  const label = (c) => (c.type === 'percent' ? `${c.value}% off` : `${formatPrice(c.value)} off`);
  const expired = (c) => c.expires_at && c.expires_at < new Date().toISOString().slice(0, 10);
  const fmtExp = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const preview = (() => {
    const v = Number(f.value);
    if (!v) return null;
    const off = f.type === 'percent' ? `${v}% off` : `${formatPrice(v)} off`;
    const cap = f.type === 'percent' && Number(f.max_discount) ? ` (up to ${formatPrice(f.max_discount)})` : '';
    const min = Number(f.min_order) ? ` on orders above ${formatPrice(f.min_order)}` : ' on any order';
    return `${off}${cap}${min}${f.expires_at ? `, till ${fmtExp(f.expires_at)}` : ''}`;
  })();
  const activeCount = (rows || []).filter((c) => c.status && !expired(c)).length;

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Coupons</h1>
          <p className="panel__sub">{rows ? `${activeCount} active · codes customers enter at checkout` : 'Loading…'}</p>
        </div>
      </div>
      <div className="asplit">
        <section className="panel panel--flush asplit__main">
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead><tr><th>Code</th><th>Discount</th><th>Min order</th><th>Used</th><th>Expires</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {rows === null ? <tr><td colSpan={7}>Loading…</td></tr> : !rows.length ? <tr><td colSpan={7}>No coupons yet. Create one with the form.</td></tr>
                  : rows.map((c) => {
                    const pct = c.usage_limit ? Math.min(100, Math.round((c.used_count / c.usage_limit) * 100)) : 0;
                    const isExpired = expired(c);
                    return (
                      <tr key={c.id} className={editId === c.id ? 'is-selected' : ''}>
                        <td><span className="codechip">{c.code}</span></td>
                        <td className="table__nowrap"><strong>{label(c)}</strong>{c.type === 'percent' && c.max_discount ? <><br /><small>Max {formatPrice(c.max_discount)}</small></> : null}</td>
                        <td className="table__nowrap">{c.min_order ? formatPrice(c.min_order) : <small>None</small>}</td>
                        <td className="table__nowrap">
                          {c.usage_limit ? (
                            <span className="usage"><span><strong>{c.used_count}</strong> / {c.usage_limit}</span><span className="usage__bar"><span style={{ width: `${pct}%` }} /></span></span>
                          ) : <small><strong>{c.used_count}</strong> · Unlimited</small>}
                        </td>
                        <td className="table__nowrap"><small>{c.expires_at ? fmtExp(c.expires_at) : 'No expiry'}</small></td>
                        <td>
                          {isExpired ? <span className="spill spill--off">Expired</span> : (
                            <button className={`spill spill--btn ${c.status ? 'spill--ok' : 'spill--off'}`} onClick={() => toggle(c)} title={c.status ? 'Click to deactivate' : 'Click to activate'}>{c.status ? 'Active' : 'Inactive'}</button>
                          )}
                        </td>
                        <td>
                          <div className="table__actions table__actions--end">
                            <button className="icb" onClick={() => copy(c.code)} aria-label={`Copy ${c.code}`} title="Copy code"><FiCopy aria-hidden="true" /></button>
                            <button className="icb" onClick={() => edit(c)} data-row-open aria-label={`Edit ${c.code}`} title="Edit"><FiEdit2 aria-hidden="true" /></button>
                            <button className="icb icb--danger" onClick={() => setDel(c)} aria-label={`Delete ${c.code}`} title="Delete"><FiTrash2 aria-hidden="true" /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>

        <form className="panel asplit__side cform" onSubmit={save} noValidate>
          <div className="panel__head"><h2>{editId ? `Edit ${f.code || 'coupon'}` : 'New coupon'}</h2>{editId && <button type="button" className="btn btn--sm btn--outline" onClick={reset}>Cancel</button>}</div>
          <FormField id="cp-code" className="cform__code" label="Code *" value={f.code} onChange={set('code')} error={errors.code} placeholder="WELCOME10" maxLength={30} />
          <div className="field">
            <label id="cp-type-l">Type</label>
            <div className="seg" role="radiogroup" aria-labelledby="cp-type-l">
              {[['percent', 'Percentage off'], ['fixed', 'Fixed amount off']].map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={f.type === v} className={f.type === v ? 'is-on' : ''} onClick={() => set('type')({ target: { value: v } })}>{l}</button>
              ))}
            </div>
          </div>
          <div className="form-grid cform__grid">
            <FormField id="cp-value" type="number" min="0" step="0.01" label={f.type === 'percent' ? 'Discount (%) *' : 'Discount (₹) *'} value={f.value} onChange={set('value')} error={errors.value} placeholder={f.type === 'percent' ? '1–100' : ''} />
            {f.type === 'percent'
              ? <FormField id="cp-max" type="number" min="0" label="Max discount (₹)" value={f.max_discount} onChange={set('max_discount')} error={errors.max_discount} placeholder="Optional" />
              : <span />}
            <FormField id="cp-min" type="number" min="0" label="Minimum order (₹)" value={f.min_order} onChange={set('min_order')} error={errors.min_order} placeholder="0" />
            <FormField id="cp-limit" type="number" min="1" label="Total uses" value={f.usage_limit} onChange={set('usage_limit')} error={errors.usage_limit} placeholder="Unlimited" />
            <FormField id="cp-exp" className="full" type="date" label="Expires on" value={f.expires_at} onChange={set('expires_at')} error={errors.expires_at} />
          </div>
          {preview && <p className="custsee">Customers see: <strong>{preview}</strong></p>}
          <div className="pform__toggle cform__active">
            <span>Active<small>{f.status === '1' ? 'Customers can use this code' : 'Code is switched off'}</small></span>
            <button type="button" role="switch" aria-checked={f.status === '1'} aria-label="Active" className="switch" onClick={() => set('status')({ target: { value: f.status === '1' ? '0' : '1' } })}><span /></button>
          </div>
          <button className="btn asplit__submit" disabled={busy}>{busy ? 'Saving…' : editId ? 'Save changes' : 'Create coupon'}</button>
        </form>
      </div>
      <ConfirmModal open={!!del} message={`Delete coupon ${del?.code}? Past orders keep their discount.`} onConfirm={remove} onCancel={() => setDel(null)} />
    </div>
  );
}
