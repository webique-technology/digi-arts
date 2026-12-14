"use client";
import { useEffect } from "react";

// Neutral placeholder shown when any image fails to load (missing file, network error)
const FALLBACK_SRC =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<g fill="none" stroke="#b9ada1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="18" y="20" width="28" height="24" rx="3"/>' +
      '<circle cx="26" cy="28" r="2.5"/>' +
      '<path d="M19 41l8-8 6 6 4-4 8 8"/>' +
      "</g></svg>"
  );

function showFallback(img) {
  if (!(img instanceof HTMLImageElement) || img.dataset.fallback || img.dataset.noFallback !== undefined) return;
  img.dataset.fallback = "1";
  // Keep React's DOM structure intact: point <picture> sources and srcset at the placeholder instead of removing them
  img.closest("picture")?.querySelectorAll("source").forEach((s) => (s.srcset = FALLBACK_SRC));
  if (img.srcset) img.srcset = FALLBACK_SRC;
  img.src = FALLBACK_SRC;
  img.classList.add("img-fallback");
}

/** Mounted once in the root layout: replaces broken images site-wide with a placeholder. */
export default function ImageFallback() {
  useEffect(() => {
    const onError = (e) => showFallback(e.target);
    // A placeholder image that later gets a new, working src goes back to normal
    const onLoad = (e) => {
      const img = e.target;
      if (img instanceof HTMLImageElement && img.dataset.fallback && img.currentSrc !== FALLBACK_SRC) {
        delete img.dataset.fallback;
        img.classList.remove("img-fallback");
      }
    };
    // Image events don't bubble, but they can be caught on the way down
    window.addEventListener("error", onError, true);
    window.addEventListener("load", onLoad, true);
    // Images that already failed before this ran (server-rendered pages)
    document.querySelectorAll("img").forEach((img) => {
      if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) showFallback(img);
    });
    return () => {
      window.removeEventListener("error", onError, true);
      window.removeEventListener("load", onLoad, true);
    };
  }, []);
  return null;
}
