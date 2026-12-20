"use client";

import { useEffect, useState } from "react";
import { RiCheckboxCircleLine, RiCloseLine } from "react-icons/ri";

export default function AccountDeletedNotice() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("account") !== "deleted") return;
    setShow(true);
    url.searchParams.delete("account");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    const t = setTimeout(() => setShow(false), 8000);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;

  return (
    <div className="site-notice" role="status">
      <RiCheckboxCircleLine className="site-notice__icon" aria-hidden="true" />
      <div>
        <strong>Your account has been deleted</strong>
        <span>You&rsquo;ve been signed out. Thanks for shopping with us.</span>
      </div>
      <button type="button" className="site-notice__close" onClick={() => setShow(false)} aria-label="Dismiss">
        <RiCloseLine aria-hidden="true" />
      </button>
    </div>
  );
}
