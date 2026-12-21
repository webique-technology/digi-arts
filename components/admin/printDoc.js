'use client';
import { adminFetch } from '@/lib/api';

export const PRINT_DOCS = [['label', 'Label'], ['invoice', 'Invoice'], ['manifest', 'Manifest']];

// The tab is opened before the request so popup blockers treat it as part of the click
export async function openPrintDoc(path, body) {
  const tab = window.open('', '_blank');
  if (tab) tab.document.write('<p style="font:14px system-ui;padding:2rem">Preparing PDF…</p>');
  try {
    const r = await adminFetch(path, { method: 'POST', ...(body ? { body } : {}) });
    if (tab) tab.location.href = r.data.url;
    else window.location.assign(r.data.url);
    return r;
  } catch (err) {
    tab?.close();
    throw err;
  }
}
