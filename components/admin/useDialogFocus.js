'use client';
import { useEffect } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Moves focus into an open dialog, keeps Tab inside it, and returns focus to the opener on close.
export default function useDialogFocus(ref, active = true) {
  useEffect(() => {
    const box = ref.current;
    if (!active || !box) return undefined;
    const opener = document.activeElement;
    const items = () => [...box.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);

    if (!box.contains(document.activeElement)) {
      const first = items()[0];
      if (first) first.focus({ preventScroll: true });
      else {
        box.setAttribute('tabindex', '-1');
        box.focus({ preventScroll: true });
      }
    }

    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const list = items();
      if (!list.length) return e.preventDefault();
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    box.addEventListener('keydown', onKey);
    return () => {
      box.removeEventListener('keydown', onKey);
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [ref, active]);
}
