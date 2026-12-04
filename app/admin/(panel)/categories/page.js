'use client';
import Link from 'next/link';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiArrowDown, FiArrowUp, FiCornerDownRight, FiEdit2, FiImage, FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import { adminFetch } from '@/lib/api';
import { IMAGE_TYPES, MAX_UPLOAD_MB, imageFileError, smallImage } from '@/lib/images';
import { useAdmin } from '@/components/admin/AdminProvider';
import ConfirmModal from '@/components/admin/ConfirmModal';

const EMPTY_IMAGE = { file: null, url: '', removed: false };
const EMPTY_FORM = { name: '', parent_id: '', slug: '', show_in_menu: true, description: '', meta_title: '', meta_description: '', adopt: true };

export default function AdminCategories() {
  const { toast, onError } = useAdmin();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [image, setImage] = useState(EMPTY_IMAGE);
  const [drag, setDrag] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [more, setMore] = useState(false);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef(null);
  const nameInput = useRef(null);
  const formRef = useRef(null);

  const load = useCallback(async () => {
    try { const r = await adminFetch('/admin/categories'); setRows(r.data || []); } catch (e) { onError(e); } finally { setLoading(false); }
  }, [onError]);
  useEffect(() => { load(); }, [load]);

  const { parents, childrenOf } = useMemo(() => {
    const childrenOf = {};
    rows.forEach((r) => { if (r.parent_id) (childrenOf[r.parent_id] ||= []).push(r); });
    return { parents: rows.filter((r) => !r.parent_id), childrenOf };
  }, [rows]);
  const byId = useMemo(() => Object.fromEntries(rows.map((r) => [r.id, r])), [rows]);

  // Only top-level categories can be parents; a category with subcategories must stay top-level
  const parentOptions = parents.filter((p) => p.id !== editRow?.id);
  const lockedTopLevel = !!editRow && (childrenOf[editRow.id]?.length || 0) > 0;
  const chosenParent = byId[form.parent_id];
  const canAdopt = !editRow && chosenParent && !chosenParent.child_count && chosenParent.product_count > 0;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const focusForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    nameInput.current?.focus({ preventScroll: true });
  };
  const reset = () => { setEditRow(null); setForm(EMPTY_FORM); setImage(EMPTY_IMAGE); setErrors({}); setMore(false); };
  const startEdit = (r) => {
    setEditRow(r);
    setErrors({});
    setForm({
      name: r.name, parent_id: r.parent_id ? String(r.parent_id) : '', slug: r.slug, show_in_menu: r.show_in_menu !== false,
      description: r.description || '', meta_title: r.meta_title || '', meta_description: r.meta_description || '', adopt: false,
    });
    setImage({ ...EMPTY_IMAGE, url: smallImage(r.image, r.image_variants) });
    focusForm();
  };
  const startSub = (parent) => {
    reset();
    setForm({ ...EMPTY_FORM, parent_id: parent.id });
    focusForm();
  };

  const pickFile = (file) => {
    if (!file) return;
    const error = imageFileError(file);
    if (error) return toast(error, 'error');
    setImage({ file, url: URL.createObjectURL(file), removed: false });
  };

  async function save(e) {
    e.preventDefault();
    if (!form.name.trim()) { setErrors({ name: 'Name is required' }); return toast('Name is required', 'error'); }
    const fd = new FormData();
    fd.append('name', form.name.trim());
    fd.append('parent_id', form.parent_id);
    fd.append('show_in_menu', form.show_in_menu ? '1' : '0');
    ['description', 'meta_title', 'meta_description'].forEach((k) => fd.append(k, form[k].trim()));
    if (editRow) fd.append('slug', form.slug.trim() || editRow.slug);
    else if (form.slug.trim()) fd.append('slug', form.slug.trim());
    if (canAdopt && form.adopt) fd.append('adopt_products', '1');
    if (image.file) fd.append('image', image.file);
    if (image.removed && !image.file) fd.append('remove_image', '1');

    setBusy(true);
    try {
      if (editRow) await adminFetch(`/admin/categories/${editRow.id}`, { method: 'PUT', body: fd });
      else await adminFetch('/admin/categories', { method: 'POST', body: fd });
      toast(editRow ? 'Category updated' : form.parent_id ? 'Subcategory added' : 'Category added'); reset(); load();
    } catch (err) {
      if (err.status === 422 && err.errors) {
        setErrors(err.errors);
        if (err.errors.slug || err.errors.meta_title || err.errors.meta_description) setMore(true);
      }
      onError(err);
    } finally { setBusy(false); }
  }

  const patch = async (r, body) => {
    try { await adminFetch(`/admin/categories/${r.id}`, { method: 'PATCH', body }); load(); } catch (e) { onError(e); }
  };
  const move = async (list, index, dir) => {
    const ids = list.map((r) => r.id);
    [ids[index], ids[index + dir]] = [ids[index + dir], ids[index]];
    try { await adminFetch('/admin/categories/reorder', { method: 'POST', body: { ids } }); load(); } catch (e) { onError(e); }
  };
  const confirmDelete = async () => {
    setBusy(true);
    try { await adminFetch(`/admin/categories/${del.id}`, { method: 'DELETE' }); toast('Category deleted'); setDel(null); if (editRow?.id === del.id) reset(); load(); }
    catch (e) { onError(e); } finally { setBusy(false); }
  };

  const row = (r, list, index, parent) => {
    const kids = childrenOf[r.id] || [];
    const parentHidden = parent && !Number(parent.status);
    return (
      <tr key={r.id} className={`${editRow?.id === r.id ? 'is-editing' : ''} ${parent ? 'cattree__child' : 'cattree__parent'}`}>
        <td className="table__media">{r.image ? <img className="catthumb" src={smallImage(r.image, r.image_variants)} alt="" /> : <span className="catthumb catthumb--empty"><FiImage aria-hidden="true" /></span>}</td>
        <td>
          <div className="cattree__name">
            {parent && <FiCornerDownRight className="cattree__branch" aria-hidden="true" />}
            <button type="button" className="table__link" onClick={() => startEdit(r)} data-row-open>{r.name}</button>
          </div>
          <small className="cattree__slug">/{r.slug}</small>
        </td>
        <td>
          {r.product_count}
          {r.unassigned_count > 0 && <Link className="cattree__warn" href={`/admin/products?category=${r.id}&subcategory=none`}>{r.unassigned_count} need a subcategory</Link>}
        </td>
        <td>
          {parent ? <span className="cattree__muted">—</span> : (
            <button className={`badge ${r.show_in_menu !== false ? 'badge--ok' : 'badge--off'}`} style={{ border: 0, cursor: 'pointer' }} onClick={() => patch(r, { show_in_menu: r.show_in_menu === false ? 1 : 0 })} title="Show in header menu">
              {r.show_in_menu !== false ? 'Shown' : 'Hidden'}
            </button>
          )}
        </td>
        <td>
          <button className={`badge ${Number(r.status) ? 'badge--ok' : 'badge--off'}`} style={{ border: 0, cursor: 'pointer' }} onClick={() => patch(r, { status: Number(r.status) ? 0 : 1 })}>{Number(r.status) ? 'Active' : 'Inactive'}</button>
          {parentHidden && Number(r.status) ? <div className="cattree__muted">Hidden by parent</div> : null}
        </td>
        <td>
          <div className="table__actions table__actions--start">
            <button className="iconbtn" disabled={index === 0} onClick={() => move(list, index, -1)} aria-label={`Move ${r.name} up`} title="Move up"><FiArrowUp aria-hidden="true" /></button>
            <button className="iconbtn" disabled={index === list.length - 1} onClick={() => move(list, index, 1)} aria-label={`Move ${r.name} down`} title="Move down"><FiArrowDown aria-hidden="true" /></button>
          </div>
        </td>
        <td>
          <div className="table__actions">
            {!parent && <button className="iconbtn" onClick={() => startSub(r)} aria-label={`Add subcategory to ${r.name}`} title="Add subcategory"><FiPlus aria-hidden="true" /></button>}
            <button className="iconbtn" onClick={() => startEdit(r)} aria-label={`Edit ${r.name}`} title="Edit"><FiEdit2 aria-hidden="true" /></button>
            <button className="iconbtn iconbtn--danger" onClick={() => setDel({ ...r, kids: kids.length })} aria-label={`Delete ${r.name}`} title="Delete"><FiTrash2 aria-hidden="true" /></button>
          </div>
        </td>
      </tr>
    );
  };

  const title = editRow ? `Edit “${editRow.name}”` : chosenParent ? `New subcategory in ${chosenParent.name}` : 'New category';
  const subCount = rows.length - parents.length;

  return (
    <div className="panel">
      <div className="panel__head">
        <h1>Categories</h1>
        {!loading && <span className="catcount">{parents.length} categories · {subCount} subcategories</span>}
      </div>

      <form ref={formRef} className="catform catform--stack" onSubmit={save} noValidate>
        <div className="catform__top">
          <div className="catform__image">
            <button
              type="button"
              className={`catform__tile ${image.url ? 'has-image' : ''} ${drag ? 'is-drag' : ''}`}
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pickFile(e.dataTransfer.files[0]); }}
              aria-label={image.url ? 'Change category image' : 'Add category image'}
            >
              {image.url ? <img src={image.url} alt="" /> : <><FiImage aria-hidden="true" /><span>Add image</span></>}
            </button>
            {image.url && (
              <button type="button" className="catform__remove" onClick={() => setImage({ file: null, url: '', removed: true })} aria-label="Remove image" title="Remove image">
                <FiX aria-hidden="true" />
              </button>
            )}
            <input ref={fileInput} type="file" accept={IMAGE_TYPES.join(',')} hidden onChange={(e) => { pickFile(e.target.files[0]); e.target.value = ''; }} />
          </div>

          <div className="catform__main">
            <label className="catform__title" htmlFor="cat-name">{title}</label>
            <div className="catform__row">
              <input ref={nameInput} id="cat-name" placeholder="Name" value={form.name} onChange={set('name')} aria-invalid={!!errors.name} />
              <select
                className="catform__parent"
                value={form.parent_id}
                onChange={set('parent_id')}
                disabled={lockedTopLevel}
                aria-label="Parent category"
                title={lockedTopLevel ? 'Move its subcategories out first to make this a subcategory' : undefined}
              >
                <option value="">Top-level category</option>
                {parentOptions.map((p) => <option key={p.id} value={p.id}>Subcategory of {p.name}</option>)}
              </select>
              <button className="btn" disabled={busy}>{busy ? 'Saving…' : editRow ? 'Save changes' : form.parent_id ? 'Add subcategory' : 'Add category'}</button>
              {(editRow || form.parent_id || form.name) && <button type="button" className="btn btn--outline" onClick={reset}>Cancel</button>}
            </div>
            {errors.name && <div className="field__error">{errors.name}</div>}
            {errors.parent_id && <div className="field__error">{errors.parent_id}</div>}
            {canAdopt && (
              <label className="catform__check">
                <input type="checkbox" checked={form.adopt} onChange={set('adopt')} />
                Move the {chosenParent.product_count} existing {chosenParent.name} product{chosenParent.product_count === 1 ? '' : 's'} into this subcategory
              </label>
            )}
            {editRow && form.parent_id !== String(editRow.parent_id || '') && editRow.product_count > 0 && (
              <p className="catform__hint">Its {editRow.product_count} product{editRow.product_count === 1 ? '' : 's'} will move along with it.</p>
            )}
            <p className="catform__hint catform__imghint">Square image, JPG, PNG or WebP up to {MAX_UPLOAD_MB} MB. Shown on the shop&apos;s category tiles.</p>
            <button type="button" className="catform__more" onClick={() => setMore(!more)} aria-expanded={more}>
              {more ? 'Hide' : 'Show'} URL, menu and SEO options
            </button>
          </div>
        </div>

        {more && (
          <div className="form-grid catform__extra">
            <div className="field">
              <label htmlFor="cat-slug">URL name</label>
              <input id="cat-slug" value={form.slug} onChange={set('slug')} placeholder={editRow ? editRow.slug : 'Generated from the name'} />
              <span className="field__hint">/products?category={form.slug || editRow?.slug || '…'}. Changing it breaks existing links to this category.</span>
              {errors.slug && <div className="field__error">{errors.slug}</div>}
            </div>
            <div className="field">
              <label htmlFor="cat-menu">Header menu</label>
              <label className="catform__check" htmlFor="cat-menu">
                <input id="cat-menu" type="checkbox" checked={form.show_in_menu} onChange={set('show_in_menu')} disabled={!!form.parent_id} />
                {form.parent_id ? 'Subcategories follow their parent' : 'Show in the header menu'}
              </label>
            </div>
            <div className="field full">
              <label htmlFor="cat-desc">Description</label>
              <textarea id="cat-desc" rows={3} value={form.description} onChange={set('description')} placeholder="Short intro shown on the category page" />
            </div>
            <div className="field">
              <label htmlFor="cat-mt">Meta title</label>
              <input id="cat-mt" value={form.meta_title} onChange={set('meta_title')} placeholder={form.name || 'Defaults to the name'} maxLength={70} />
              <span className="field__hint">{form.meta_title.length}/70</span>
              {errors.meta_title && <div className="field__error">{errors.meta_title}</div>}
            </div>
            <div className="field">
              <label htmlFor="cat-md">Meta description</label>
              <textarea id="cat-md" rows={2} value={form.meta_description} onChange={set('meta_description')} maxLength={170} />
              <span className="field__hint">{form.meta_description.length}/170</span>
              {errors.meta_description && <div className="field__error">{errors.meta_description}</div>}
            </div>
          </div>
        )}
      </form>

      <div className="table-wrap">
        <table className="table cattree">
          <thead><tr><th className="table__media">Image</th><th>Name</th><th>Products</th><th>Menu</th><th>Status</th><th>Order</th><th aria-label="Actions" /></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={7}>Loading…</td></tr> : !rows.length ? <tr><td colSpan={7}>No categories yet.</td></tr>
              : parents.map((p, i) => (
                <Fragment key={p.id}>
                  {row(p, parents, i, null)}
                  {(childrenOf[p.id] || []).map((c, j, list) => row(c, list, j, p))}
                </Fragment>
              ))}
          </tbody>
        </table>
      </div>
      <ConfirmModal
        open={!!del}
        message={del?.kids
          ? `“${del.name}” still has ${del.kids} subcategor${del.kids === 1 ? 'y' : 'ies'}. Move or delete them first.`
          : `Delete category “${del?.name}”? Categories that still have products can't be deleted.`}
        title={del?.kids ? 'Can’t delete yet' : undefined}
        confirmText={del?.kids ? 'OK' : 'Delete'}
        busy={busy}
        onConfirm={del?.kids ? () => setDel(null) : confirmDelete}
        onCancel={() => setDel(null)}
      />
    </div>
  );
}
