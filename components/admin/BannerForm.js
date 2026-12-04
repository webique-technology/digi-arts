'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { adminFetch, imageUrl } from '@/lib/api';
import { useAdmin } from './AdminProvider';
import { SingleImage } from './ImageDropzone';
import ProductPicker from './ProductPicker';

// Sizes follow the rendered boxes in styles/_heroSlider.scss and the festival/best-seller blocks in _pages.scss
export const PLACEMENTS = [
  { value: 'hero', label: 'Hero slider', limit: null, desktop: [1920, 700], mobile: [800, 860], aspect: '16 / 6', text: true,
    hint: 'Full-width slider at the top of the home page.' },
  { value: 'promo', label: 'Promo cards', limit: 3, desktop: [1100, 560], mobile: [800, 900], aspect: '4 / 3', text: true,
    desktopNote: '1200×930 for the first (featured) card, 1100×560 for the others',
    hint: 'Cards below Shop by Category. The first one is the large featured card; use 3 for the full layout.' },
  { value: 'bestseller_side', label: 'Best sellers side', limit: 2, desktop: [800, 1200], mobile: [1000, 520], aspect: '2 / 3', text: false,
    hint: 'Image slides beside the Best Sellers products.' },
];
export const placementOf = (v) => PLACEMENTS.find((p) => p.value === v) || PLACEMENTS[0];

const size = ([w, h]) => `${w}×${h}`;
const dateOnly = (d) => (d ? String(d).slice(0, 10) : '');

const sizeWarning = (dim, [w, h]) =>
  dim && (dim.w < w || dim.h < h)
    ? `This image is ${dim.w}×${dim.h}, smaller than the recommended ${w}×${h}. It may look blurry.`
    : '';

const categoryOptions = (cats) => {
  const byId = Object.fromEntries(cats.map((c) => [c.id, c]));
  return cats
    .map((c) => ({ slug: c.slug, label: byId[c.parent_id] ? `${byId[c.parent_id].name} › ${c.name}` : c.name }))
    .sort((a, b) => a.label.localeCompare(b.label));
};

export default function BannerForm({ banner, placement }) {
  const router = useRouter();
  const { toast, onError } = useAdmin();
  const [f, setF] = useState({
    placement: banner?.placement || placementOf(placement).value,
    title: banner?.title || '', subtitle: banner?.subtitle || '',
    cta_label: banner?.cta_label || '', alt_text: banner?.alt_text || '', show_text: banner?.show_text ?? true,
    link_type: banner?.link_type || 'url', link_ref: banner?.link_ref || '', link_url: banner?.link_url || '',
    status: String(banner?.status ?? 1),
    start_date: dateOnly(banner?.start_date), end_date: dateOnly(banner?.end_date),
  });
  const [desk, setDesk] = useState({ file: null, url: banner ? imageUrl(banner.image_desktop) : '' });
  const [mob, setMob] = useState({ file: null, url: banner?.image_mobile ? imageUrl(banner.image_mobile) : '', removed: false });
  const [dims, setDims] = useState({});
  const [cats, setCats] = useState([]);
  const [linkProduct, setLinkProduct] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const p = placementOf(f.placement);

  useEffect(() => {
    adminFetch('/admin/categories').then((r) => setCats(r.data || [])).catch(onError);
  }, [onError]);

  const initialProductSlug = banner?.link_type === 'product' ? banner.link_ref : '';
  useEffect(() => {
    if (!initialProductSlug) return;
    adminFetch(`/admin/products?q=${encodeURIComponent(initialProductSlug)}&limit=10`)
      .then((r) => setLinkProduct((r.data || []).find((x) => x.slug === initialProductSlug) || { id: initialProductSlug, slug: initialProductSlug, title: initialProductSlug }))
      .catch(onError);
  }, [initialProductSlug, onError]);

  const catOptions = useMemo(() => categoryOptions(cats), [cats]);

  const measure = (key, url) => {
    const img = new window.Image();
    img.onload = () => setDims((d) => ({ ...d, [key]: { w: img.naturalWidth, h: img.naturalHeight } }));
    img.src = url;
  };

  const setLinkType = (link_type) => setF((s) => ({ ...s, link_type, link_ref: link_type === s.link_type ? s.link_ref : '' }));

  async function submit(ev) {
    ev.preventDefault();
    const e = {};
    if (!f.title.trim()) e.title = 'Title is required';
    if (!desk.url) e.image_desktop = 'Desktop image is required';
    if (f.link_type === 'url' && f.link_url.trim() && !/^(\/(?!\/)|https:\/\/)/.test(f.link_url.trim()))
      e.link_url = 'Link must start with / or https://';
    if (f.link_type !== 'url' && !f.link_ref) e.link_ref = f.link_type === 'category' ? 'Choose a category' : 'Choose a product';
    if (f.start_date && f.end_date && f.end_date < f.start_date) e.end_date = 'End date must be after start date';
    setErrors(e); if (Object.keys(e).length) return;

    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, k === 'show_text' ? (v ? '1' : '0') : v));
    if (desk.file) fd.append('image_desktop', desk.file);
    if (mob.file) fd.append('image_mobile', mob.file);
    if (mob.removed && !mob.file) fd.append('remove_mobile', '1');

    setBusy(true);
    try {
      await adminFetch(banner ? `/admin/banners/${banner.id}` : '/admin/banners', { method: 'POST', body: fd });
      toast(banner ? 'Banner updated' : 'Banner created');
      router.push(`/admin/banners?placement=${f.placement}`);
    } catch (err) {
      if (err.status === 422 && err.errors) setErrors(err.errors);
      onError(err);
    } finally { setBusy(false); }
  }

  const Err = ({ k }) => (errors[k] ? <div className="field__error">{errors[k]}</div> : null);
  const Warn = ({ text }) => (text ? <div className="field__warn">{text}</div> : null);

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <div className="panel__head"><h1>{banner ? 'Edit banner' : 'Add banner'}</h1><Link href={`/admin/banners?placement=${f.placement}`} className="btn btn--outline btn--sm">← Back</Link></div>
      <div className="form-grid">
        <div className="field"><label htmlFor="b-place">Placement</label>
          <select id="b-place" value={f.placement} onChange={set('placement')}>
            {PLACEMENTS.map((x) => <option key={x.value} value={x.value}>{x.label}{x.limit ? ` (max ${x.limit} active)` : ''}</option>)}
          </select><Err k="placement" /></div>
        <div className="field"><label htmlFor="b-status">Status</label>
          <select id="b-status" value={f.status} onChange={set('status')}><option value="1">Active</option><option value="0">Inactive</option></select><Err k="status" /></div>
        <div className="field"><label htmlFor="b-title">Title *</label><input id="b-title" value={f.title} onChange={set('title')} /><Err k="title" /></div>
        <div className="field"><label htmlFor="b-sub">{f.placement === 'promo' ? 'Label' : 'Subtitle'}</label><input id="b-sub" value={f.subtitle} onChange={set('subtitle')} /></div>
        {p.text && (
          <div className="field"><label htmlFor="b-cta">Button label</label><input id="b-cta" value={f.cta_label} onChange={set('cta_label')} placeholder="Explore Collection" /></div>
        )}
        <div className="field"><label htmlFor="b-alt">Alt text</label><input id="b-alt" value={f.alt_text} onChange={set('alt_text')} />
          <span className="field__hint">Describes the image for screen readers. Leave empty to use the title.</span></div>
        {p.text && (
          <div className="field full">
            <div className="choices">
              <label><input type="checkbox" checked={f.show_text} onChange={(e) => setF((s) => ({ ...s, show_text: e.target.checked }))} /> Show text over image</label>
            </div>
            <span className="field__hint">Turn off when the image already contains its own text.</span>
          </div>
        )}

        <div className="field full" role="group" aria-labelledby="b-link-label">
          <label id="b-link-label">Link</label>
          <div className="choices">
            {[['url', 'Custom URL'], ['category', 'Category'], ['product', 'Product']].map(([v, l]) => (
              <label key={v}><input type="radio" name="link_type" value={v} checked={f.link_type === v} onChange={() => setLinkType(v)} /> {l}</label>
            ))}
          </div>
          {f.link_type === 'url' && (<>
            <input aria-label="Link URL" value={f.link_url} onChange={set('link_url')} placeholder="/products" /><Err k="link_url" />
          </>)}
          {f.link_type === 'category' && (<>
            <select aria-label="Category" value={f.link_ref} onChange={set('link_ref')}>
              <option value="">Choose a category…</option>
              {catOptions.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
            </select><Err k="link_ref" />
          </>)}
          {f.link_type === 'product' && (<>
            <ProductPicker
              value={f.link_ref ? linkProduct : null}
              onChange={(product) => { setLinkProduct(product); setF((s) => ({ ...s, link_ref: product?.slug || '' })); }}
              invalid={!!errors.link_ref}
            /><Err k="link_ref" />
          </>)}
          <Err k="link_type" />
        </div>

        <div className="field"><label htmlFor="b-start">Start date</label><input id="b-start" type="date" value={f.start_date} onChange={set('start_date')} /><Err k="start_date" /></div>
        <div className="field"><label htmlFor="b-end">End date</label><input id="b-end" type="date" value={f.end_date} onChange={set('end_date')} /><Err k="end_date" /></div>
        <div className="full"><SingleImage label={`Desktop image * (recommended ${p.desktopNote || size(p.desktop)})`} url={desk.url} aspect={p.aspect}
          onFile={(file, url) => { setDesk({ file, url }); measure('desk', url); }} onReject={(m) => toast(m, 'error')} error={errors.image_desktop} />
          <Warn text={desk.file && sizeWarning(dims.desk, p.desktop)} /></div>
        <div className="full"><SingleImage label={`Mobile image (recommended ${size(p.mobile)})`} url={mob.url} aspect={`${p.mobile[0]} / ${p.mobile[1]}`}
          onFile={(file, url) => { setMob({ file, url, removed: false }); measure('mob', url); }}
          onClear={() => { setMob({ file: null, url: '', removed: true }); setDims((d) => ({ ...d, mob: null })); }}
          onReject={(m) => toast(m, 'error')} />
          <Warn text={mob.file && sizeWarning(dims.mob, p.mobile)} /></div>
      </div>
      <button className="btn" disabled={busy}>{busy ? 'Saving…' : banner ? 'Update banner' : 'Create banner'}</button>
    </form>
  );
}
