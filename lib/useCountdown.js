"use client";

import { useEffect, useState } from "react";

// Seconds left on a timer; call start(n) to (re)start it
export default function useCountdown() {
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  return [left, (n) => setLeft(Math.max(0, Math.ceil(Number(n) || 0)))];
}

export const formatWait = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s}s`);
