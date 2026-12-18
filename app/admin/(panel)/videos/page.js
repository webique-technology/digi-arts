'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FiArrowDown, FiArrowUp, FiEdit2, FiTrash2, FiYoutube } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { useAdmin } from '@/components/admin/AdminProvider';
import ConfirmModal from '@/components/admin/ConfirmModal';
import ProductPicker from '@/components/admin/ProductPicker';

const MAX_ACTIVE = 12;
const ID_RE = /^[A-Za-z0-9_-]{11}$/;
const EMPTY = { url: '', title: '', product: null, status: '1' };

// Same rules as the server (models/Video.js) so the preview matches what gets saved
const parseYouTubeId = (input) => {
  const s = String(input || '').trim();
  if (ID_RE.test(s)) return s;
  let u;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
  const [, first, second] = u.pathname.split('/');
  let id = null;
  if (host === 'youtu.be') id = first;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (first === 'watch') id = u.searchParams.get('v');
    else if (first === 'shorts' || first === 'embed') id = second;
  }
  return id && ID_RE.test(id) ? id : null;
};

const thumbnail = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

export default function AdminVideos() {
  const { toast, onError } = useAdmin();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [f, setF] = useState(EMPTY);
  const [editRow, setEditRow] = useState(null);
  const [errors, setErrors] = useState({});
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const urlInput = useRef(null);

  const load = useCallback(async () => {
    try { const r = await adminFetch('/admin/videos'); setRows(r.data || []); } catch (e) { onError(e); } finally { setLoading(false); }
  }, [onError]);
  useEffect(() => { load(); }, [load]);

  const previewId = parseYouTubeId(f.url);
  const activeCount = rows.filter((r) => Number(r.status)).length;

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const reset = () => { setEditRow(null); setF(EMPTY); setErrors({}); };
  const startEdit = (r) => {
    setEditRow(r);
    setF({ url: r.url, title: r.title || '', product: r.product || null, status: String(r.status) });
    setErrors({});
    urlInput.current?.focus();
  };

  async function save(e) {
    e.preventDefault();
    if (!previewId) return setErrors({ url: 'Enter a valid YouTube link' });
    setErrors({});
    setBusy(true);
    const body = { url: f.url.trim(), title: f.title.trim(), product_id: f.product?.id || null, status: Number(f.status) };
    try {
      if (editRow) await adminFetch(`/admin/videos/${editRow.id}`, { method: 'PUT', body });
      else await adminFetch('/admin/videos', { method: 'POST', body });
      toast(editRow ? 'Video updated' : 'Video added'); reset(); load();
    } catch (err) {
      if (err.status === 422 && err.errors) setErrors(err.errors);
      onError(err);
    } finally { setBusy(false); }
  }

  const toggle = async (r) => {
    try { await adminFetch(`/admin/videos/${r.id}`, { method: 'PATCH', body: { status: Number(r.status) ? 0 : 1 } }); load(); } catch (e) { onError(e); }
  };

  const move = async (i, d) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    setRows(next);
    setMoving(true);
    try { await adminFetch('/admin/videos/reorder', { method: 'POST', body: { ids: next.map((r) => r.id) } }); }
    catch (e) { onError(e); load(); } finally { setMoving(false); }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try { await adminFetch(`/admin/videos/${del.id}`, { method: 'DELETE' }); toast('Video deleted'); if (editRow?.id === del.id) reset(); setDel(null); load(); }
    catch (e) { onError(e); } finally { setBusy(false); }
  };

  const Err = ({ k }) => (errors[k] ? <div className="field__error">{errors[k]}</div> : null);

  return (
    <div className="panel">
      <div className="panel__head">
        <div>
          <h1>Videos</h1>
          <p className="panel__sub">Short videos shown in the home page video strip.</p>
        </div>
        {!loading && <span className="catcount">{activeCount} of {MAX_ACTIVE} active</span>}
      </div>

      <form className="catform catform--video" onSubmit={save} noValidate>
        <div className={`catform__image ${previewId ? '' : 'is-empty'}`}>
          <div className={`catform__tile catform__tile--video ${previewId ? 'has-image' : ''}`}>
            {previewId ? <img src={thumbnail(previewId)} alt="Video thumbnail preview" /> : <><FiYoutube aria-hidden="true" /><span>Preview</span></>}
          </div>
        </div>

        <div className="catform__main">
          <p className="catform__title">{editRow ? `Edit “${editRow.title || 'video'}”` : 'New video'}</p>
          <div className="form-grid" style={{ marginBottom: 0 }}>
            <div className="field full">
              <label htmlFor="v-url">YouTube link *</label>
              <input ref={urlInput} id="v-url" value={f.url} onChange={set('url')} placeholder="https://www.youtube.com/shorts/…" />
              {errors.url ? <Err k="url" />
                : <span className="field__hint">{f.url.trim() && !previewId ? 'This doesn’t look like a YouTube link yet.' : 'Paste a Shorts, watch, youtu.be or embed link.'}</span>}
            </div>
            <div className="field">
              <label htmlFor="v-title">Title</label>
              <input id="v-title" value={f.title} onChange={set('title')} maxLength={200} placeholder="Used as the video’s label" />
              <Err k="title" />
            </div>
            <div className="field">
              <label htmlFor="v-status">Status</label>
              <select id="v-status" value={f.status} onChange={set('status')}><option value="1">Active</option><option value="0">Inactive</option></select>
              <Err k="status" />
            </div>
            <div className="field full">
              <label htmlFor="v-product">Linked product</label>
              <ProductPicker
                id="v-product"
                value={f.product}
                onChange={(product) => setF((s) => ({ ...s, product }))}
                placeholder="No product linked"
                invalid={!!errors.product_id}
              />
              {errors.product_id ? <Err k="product_id" /> : <span className="field__hint">Adds a “Shop this product” link under the video.</span>}
            </div>
          </div>
          <div className="catform__row">
            <button className="btn" disabled={busy}>{busy ? 'Saving…' : editRow ? 'Save changes' : 'Add video'}</button>
            {editRow && <button type="button" className="btn btn--outline" onClick={reset}>Cancel</button>}
          </div>
          <p className="catform__hint">Up to {MAX_ACTIVE} active videos show in the home page’s “Trending Now on YouTube” row, in the order below.</p>
        </div>
      </form>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th className="table__media">Video</th><th>Title</th><th>Product</th><th>Order</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={6}>Loading…</td></tr>
              : !rows.length ? <tr><td colSpan={6}>No videos yet. The YouTube row stays hidden on the home page until you add one.</td></tr>
              : rows.map((r, i) => (
                <tr key={r.id} className={editRow?.id === r.id ? 'is-editing' : ''}>
                  <td className="table__media">
                    <a href={r.url} target="_blank" rel="noreferrer" title="Open on YouTube">
                      <img className="videothumb" src={r.thumbnail} alt="" loading="lazy" />
                    </a>
                  </td>
                  <td><button type="button" className="table__link" onClick={() => startEdit(r)} data-row-open>{r.title || 'Untitled video'}</button></td>
                  <td>
                    {r.product
                      ? <a href={`/products/${r.product.slug}`} target="_blank" rel="noreferrer">{r.product.title}{Number(r.product.status) ? '' : ' (inactive)'}</a>
                      : '—'}
                  </td>
                  <td>
                    <div className="table__actions" style={{ justifyContent: 'flex-start' }}>
                      <button className="iconbtn" onClick={() => move(i, -1)} disabled={moving || i === 0} style={i === 0 ? { opacity: 0.35 } : undefined} aria-label="Move up" title="Move up"><FiArrowUp aria-hidden="true" /></button>
                      <button className="iconbtn" onClick={() => move(i, 1)} disabled={moving || i === rows.length - 1} style={i === rows.length - 1 ? { opacity: 0.35 } : undefined} aria-label="Move down" title="Move down"><FiArrowDown aria-hidden="true" /></button>
                    </div>
                  </td>
                  <td><button className={`badge ${Number(r.status) ? 'badge--ok' : 'badge--off'}`} style={{ border: 0, cursor: 'pointer' }} onClick={() => toggle(r)}>{Number(r.status) ? 'Active' : 'Inactive'}</button></td>
                  <td>
                    <div className="table__actions">
                      <button className="iconbtn" onClick={() => startEdit(r)} aria-label={`Edit ${r.title || 'video'}`} title="Edit"><FiEdit2 aria-hidden="true" /></button>
                      <button className="iconbtn iconbtn--danger" onClick={() => setDel(r)} aria-label={`Delete ${r.title || 'video'}`} title="Delete"><FiTrash2 aria-hidden="true" /></button>
                    </div>
                  </td>
                </tr>))}
          </tbody>
        </table>
      </div>
      <ConfirmModal open={!!del} message={`Delete video “${del?.title || del?.youtube_id}”?`} busy={busy} onConfirm={confirmDelete} onCancel={() => setDel(null)} />
    </div>
  );
}
