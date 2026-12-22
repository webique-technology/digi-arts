'use client';
import { useRef, useState } from 'react';
import { FiChevronLeft, FiChevronRight, FiLink, FiPlay, FiStar, FiTrash2, FiUpload } from 'react-icons/fi';
import { IMAGE_TYPES, MAX_UPLOAD_MB, imageFileError } from '@/lib/images';
import { isHttpUrl, mediaKind, youtubeThumb } from '@/lib/media';

const KIND_LABEL = { image: 'image', video: 'video', youtube: 'YouTube video' };

const ok = (file, onReject) => {
  const error = imageFileError(file);
  if (error) onReject?.(error);
  return !error;
};

/** Multi-media: drag & drop or add by link, preview, choose primary, reorder, remove. */
export default function ImageDropzone({ items, onChange, primary, onPrimary, max = 10, onReject }) {
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState('');

  const addLink = () => {
    const url = link.trim();
    if (!isHttpUrl(url)) { setLinkError('Paste a full link starting with http:// or https://'); return; }
    if (items.length >= max) { setLinkError(`Maximum ${max} items`); return; }
    if (items.some((it) => it.link === url)) { setLinkError('This link is already added'); return; }
    const kind = mediaKind(url);
    const next = [...items, { key: `l-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, link: url, kind, url: kind === 'youtube' ? youtubeThumb(url) : url }];
    onChange(next);
    if (!primary && kind === 'image') onPrimary(next[next.length - 1].key);
    setLink('');
    setLinkError('');
  };

  const add = (files) => {
    const next = [...items];
    Array.from(files).forEach((file) => {
      if (!ok(file, onReject)) return;
      if (next.length >= max) { onReject?.(`Maximum ${max} images`); return; }
      next.push({ key: `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, file, url: URL.createObjectURL(file) });
    });
    onChange(next);
    if (!primary && next[0]) onPrimary(next[0].key);
  };
  const move = (i, d) => {
    const j = i + d; if (j < 0 || j >= items.length) return;
    const n = [...items]; [n[i], n[j]] = [n[j], n[i]]; onChange(n);
  };
  const remove = (i) => {
    const it = items[i]; if (it.file) URL.revokeObjectURL(it.url);
    const n = items.filter((_, x) => x !== i); onChange(n);
    if (it.key === primary) onPrimary(n[0]?.key || '');
  };

  const dropProps = {
    onDragOver: (e) => { e.preventDefault(); setDrag(true); },
    onDragLeave: () => setDrag(false),
    onDrop: (e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); },
  };
  const browse = () => input.current?.click();

  return (
    <div>
      <input ref={input} type="file" accept={IMAGE_TYPES.join(',')} multiple hidden
        onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      {!items.length ? (
        <div className={`dropzone ${drag ? 'is-drag' : ''}`} role="button" tabIndex={0} onClick={browse}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && browse()} {...dropProps}>
          <FiUpload aria-hidden="true" className="dropzone__ic" />
          Drag &amp; drop images here, or click to browse<br /><small>JPG, PNG, WebP · max {MAX_UPLOAD_MB} MB each · up to {max}</small>
        </div>
      ) : (
        <div className="mgrid">
          {items.map((it, i) => {
            const isPrimary = it.key === primary;
            return (
              <figure key={it.key} className={`mgrid__item${isPrimary ? ' is-primary' : ''}`}>
                {it.kind === 'video' ? (
                  <video src={it.url} muted playsInline preload="metadata" aria-label={`Video ${i + 1}`} />
                ) : (
                  <img src={it.url} alt={`${KIND_LABEL[it.kind || 'image']} ${i + 1}`} onError={(e) => { e.currentTarget.closest('figure')?.classList.add('is-broken'); }} />
                )}
                {it.kind && it.kind !== 'image' && <span className="mgrid__play" aria-hidden="true"><FiPlay /></span>}
                {(it.link || it.linked) && <span className="mgrid__tag" title={it.link || it.linked}><FiLink aria-hidden="true" /> Link</span>}
                <span className="mgrid__broken">Can&rsquo;t load this link</span>
                {isPrimary && <span className="mgrid__badge">Primary</span>}
                <div className="mgrid__bar">
                  {!isPrimary && <button type="button" onClick={() => onPrimary(it.key)} aria-label={`Make image ${i + 1} the primary image`} title="Make primary"><FiStar aria-hidden="true" /></button>}
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move image ${i + 1} left`} title="Move left"><FiChevronLeft aria-hidden="true" /></button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move image ${i + 1} right`} title="Move right"><FiChevronRight aria-hidden="true" /></button>
                  <button type="button" className="is-danger" onClick={() => remove(i)} aria-label={`Remove image ${i + 1}`} title="Remove"><FiTrash2 aria-hidden="true" /></button>
                </div>
              </figure>
            );
          })}
          {items.length < max && (
            <button type="button" className={`mgrid__add${drag ? ' is-drag' : ''}`} onClick={browse} {...dropProps}>
              <FiUpload aria-hidden="true" />
              <span>Add</span>
            </button>
          )}
        </div>
      )}
      <div className="mlink">
        <label htmlFor="media-link" className="mlink__label">Or add by link</label>
        <div className="mlink__row">
          <FiLink aria-hidden="true" className="mlink__ic" />
          <input
            id="media-link"
            type="url"
            inputMode="url"
            placeholder="https://… image, video (.mp4) or YouTube link"
            value={link}
            onChange={(e) => { setLink(e.target.value); setLinkError(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }}
            aria-invalid={Boolean(linkError)}
            aria-describedby={linkError ? 'media-link-error' : 'media-link-hint'}
            disabled={items.length >= max}
          />
          <button type="button" className="btn btn--sm" onClick={addLink} disabled={!link.trim() || items.length >= max}>Add link</button>
        </div>
        {linkError
          ? <div id="media-link-error" className="field__error" role="alert">{linkError}</div>
          : <small id="media-link-hint" className="mlink__hint">Linked media isn't copied to your server: if the link stops working, it disappears from the product.</small>}
      </div>
    </div>
  );
}

/** Single image picker with preview (used for banners). */
export function SingleImage({ label, url, onFile, onClear, aspect = '16 / 6', onReject, error }) {
  const input = useRef(null);
  const pick = (file) => { if (file && ok(file, onReject)) onFile(file, URL.createObjectURL(file)); };
  return (
    <div className="field">
      <label>{label}</label>
      <div className="dropzone" style={{ padding: url ? 8 : undefined }} role="button" tabIndex={0}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
        {url ? <img src={url} alt={`${label} preview`} style={{ width: '100%', aspectRatio: aspect, objectFit: 'cover', borderRadius: 6 }} /> : <>Click or drop an image<br /><small>JPG, PNG, WebP · max {MAX_UPLOAD_MB} MB</small></>}
        <input ref={input} type="file" accept={IMAGE_TYPES.join(',')} hidden onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }} />
      </div>
      {url && onClear && <button type="button" className="btn btn--sm btn--outline" style={{ marginTop: 6 }} onClick={onClear}>Remove</button>}
      {error && <div className="field__error">{error}</div>}
    </div>
  );
}
