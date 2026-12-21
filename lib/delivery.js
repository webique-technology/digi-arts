"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

// Delivery estimates per pincode, cached for this browser session so repeat checks skip the API
const CACHE_PREFIX = "delivery-estimate:";
const PINCODE_KEY = "delivery-pincode";
const TTL_MS = 6 * 60 * 60 * 1000;

const session = () => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

const readCache = (pincode) => {
  try {
    const hit = JSON.parse(session()?.getItem(CACHE_PREFIX + pincode) || "null");
    return hit && Date.now() - hit.at < TTL_MS ? hit.value : null;
  } catch {
    return null;
  }
};

export const isPincode = (v) => /^[1-9]\d{5}$/.test(String(v || ""));

export async function getDeliveryEstimate(pincode) {
  const cached = readCache(pincode);
  if (cached) return cached;
  const r = await apiFetch(`/delivery/estimate?pincode=${encodeURIComponent(pincode)}`);
  try {
    session()?.setItem(CACHE_PREFIX + pincode, JSON.stringify({ at: Date.now(), value: r.data }));
  } catch {}
  return r.data;
}

// The pincode the visitor last checked, so other pages can reuse it this session
export const savedPincode = () => session()?.getItem(PINCODE_KEY) || "";
export const savePincode = (pincode) => {
  try {
    session()?.setItem(PINCODE_KEY, pincode);
  } catch {}
};

// "2026-12-24", "Dec 24, 2026" or "2026-12-24 23:59:59" -> "Thu, 24 Dec"
export function formatDeliveryDate(value) {
  if (!value) return "";
  const s = String(value);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = iso ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])) : new Date(s.replace(/,/, ""));
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

// Estimate for a pincode; does nothing until it is a valid 6-digit pincode
export function useDeliveryEstimate(pincode) {
  const [state, setState] = useState({ loading: false, data: null, error: "" });
  useEffect(() => {
    if (!isPincode(pincode)) {
      setState({ loading: false, data: null, error: "" });
      return;
    }
    let live = true;
    const cached = readCache(pincode);
    if (cached) {
      setState({ loading: false, data: cached, error: "" });
      return;
    }
    setState({ loading: true, data: null, error: "" });
    getDeliveryEstimate(pincode)
      .then((data) => live && setState({ loading: false, data, error: "" }))
      .catch((err) => live && setState({ loading: false, data: null, error: err.message || "Couldn't check delivery right now" }));
    return () => {
      live = false;
    };
  }, [pincode]);
  return state;
}
