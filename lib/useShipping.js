"use client";

import { useEffect, useState } from "react";
import { apiUrl } from "@/lib/api";

export const SHIPPING_DEFAULT = { mode: "free_above", flat_rate: 80, free_above: 999 };

let cached = null;
let pending = null;

const load = () => {
  if (!pending) {
    pending = fetch(apiUrl("/settings/shipping"), { credentials: "include" })
      .then((r) => r.json())
      .then((j) => (cached = { ...SHIPPING_DEFAULT, ...(j.data || {}) }))
      .catch(() => SHIPPING_DEFAULT)
      .finally(() => {
        // Refetch on the next mount after a minute so admin changes show without a reload
        setTimeout(() => (pending = null), 60000);
      });
  }
  return pending;
};

// Delivery rule set by the admin. The server recalculates it on every order.
export default function useShipping() {
  const [cfg, setCfg] = useState(cached || SHIPPING_DEFAULT);
  const [ready, setReady] = useState(Boolean(cached));
  useEffect(() => {
    let live = true;
    load().then((c) => {
      if (live) {
        setCfg(c);
        setReady(true);
      }
    });
    return () => {
      live = false;
    };
  }, []);
  return { ...cfg, ready };
}
