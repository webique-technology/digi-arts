'use client';
import { useEffect, useRef, useState } from 'react';
import { FiCheck, FiCopy } from 'react-icons/fi';

// The textarea route covers browsers or frames where the Clipboard API is blocked
function copyFallback(text) {
  const t = Object.assign(document.createElement('textarea'), { value: text });
  t.setAttribute('readonly', '');
  t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  // Inside an open dialog, so its focus trap doesn't pull focus away mid-copy
  (document.activeElement?.closest('[role="dialog"]') || document.body).appendChild(t);
  t.select();
  const ok = document.execCommand('copy');
  t.remove();
  if (!ok) throw new Error('Copy failed');
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    copyFallback(text);
  }
}

// A value with a copy button; clicking the value itself also copies it
export default function CopyText({ value, label = 'value', code = true, className = '' }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!value) return null;

  const run = async (e) => {
    e.stopPropagation();
    try {
      await copy(String(value));
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const Text = code ? 'code' : 'span';
  return (
    <span className={`copytext${copied ? ' is-copied' : ''} ${className}`.trim()}>
      <Text className="copytext__value" onClick={run} title={`Click to copy ${label}`}>{value}</Text>
      <button type="button" className="copytext__btn" onClick={run} aria-label={`Copy ${label}`} title={copied ? 'Copied' : `Copy ${label}`}>
        {copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
      </button>
      <span className="visually-hidden" role="status">{copied ? `${label} copied` : ''}</span>
    </span>
  );
}
