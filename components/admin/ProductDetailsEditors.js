"use client";
import { useEffect, useRef, useState } from "react";
import { FiPlus, FiX } from "react-icons/fi";
import { MdDragIndicator } from "react-icons/md";

// Focuses input #index inside the container once the rows have re-rendered
function useFocusAfterRender(container, deps) {
  const pending = useRef(null);
  useEffect(() => {
    if (pending.current === null) return;
    container.current?.querySelectorAll("input")[pending.current]?.focus();
    pending.current = null;
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return (index) => (pending.current = index);
}

// Rows reorder by dragging their grip handle
function useRowDrag(list, onChange) {
  const [armed, setArmed] = useState(null);
  const [over, setOver] = useState(null);
  const rowProps = (i) => ({
    draggable: armed === i,
    onDragStart: (e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); },
    onDragOver: (e) => { if (armed === null) return; e.preventDefault(); setOver(i); },
    onDrop: (e) => {
      e.preventDefault();
      const from = Number(e.dataTransfer.getData("text/plain"));
      if (!Number.isNaN(from) && from !== i) {
        const next = [...list];
        const [moved] = next.splice(from, 1);
        next.splice(i, 0, moved);
        onChange(next);
      }
      setOver(null);
      setArmed(null);
    },
    onDragEnd: () => { setArmed(null); setOver(null); },
    "data-over": over === i && armed !== i ? "" : undefined,
  });
  const handle = (i) => (
    <span className="listedit__grip" title="Drag to reorder" aria-hidden="true" onPointerDown={() => setArmed(i)} onPointerUp={() => setArmed(null)}>
      <MdDragIndicator />
    </span>
  );
  return { rowProps, handle };
}

export function FeatureList({ items, onChange, error }) {
  const box = useRef(null);
  const focusRow = useFocusAfterRender(box, [items]);
  const { rowProps, handle } = useRowDrag(items, onChange);
  const update = (i, value) => onChange(items.map((it, n) => (n === i ? value : it)));
  const insertAfter = (i, values) => {
    onChange([...items.slice(0, i + 1), ...values, ...items.slice(i + 1)]);
    focusRow(i + values.length);
  };

  return (
    <div className="listedit" ref={box}>
      {items.map((item, i) => (
        <div className="listedit__row" key={i} {...rowProps(i)}>
          {handle(i)}
          <input
            value={item}
            placeholder="e.g. Pack of 1 decorative kandil"
            aria-label={`Feature ${i + 1}`}
            onChange={(e) => update(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                insertAfter(i, [""]);
              }
            }}
            onPaste={(e) => {
              const lines = e.clipboardData.getData("text").split(/\r?\n/).map((l) => l.replace(/^[\s•*✓-]+/, "").trim()).filter(Boolean);
              if (lines.length < 2) return;
              e.preventDefault();
              // An empty row takes the first line; a filled row keeps its text and the lines go below it
              if (!items[i].trim()) {
                const [first, ...rest] = lines;
                onChange([...items.slice(0, i), first, ...rest, ...items.slice(i + 1)]);
                focusRow(i + lines.length - 1);
              } else insertAfter(i, lines);
            }}
          />
          <button type="button" className="icb icb--danger" onClick={() => onChange(items.filter((_, n) => n !== i))} aria-label={`Remove feature ${i + 1}`} title="Remove">
            <FiX aria-hidden="true" />
          </button>
        </div>
      ))}
      <button type="button" className="btn btn--sm btn--outline listedit__add" onClick={() => insertAfter(items.length - 1, [""])}>
        <FiPlus aria-hidden="true" /> Add feature
      </button>
      {error && <div className="field__error">{error}</div>}
    </div>
  );
}

export function SpecTable({ rows, onChange, error }) {
  const box = useRef(null);
  const focusRow = useFocusAfterRender(box, [rows]);
  const { rowProps, handle } = useRowDrag(rows, onChange);
  const update = (i, key, value) => onChange(rows.map((r, n) => (n === i ? { ...r, [key]: value } : r)));
  const add = () => {
    onChange([...rows, { label: "", value: "" }]);
    focusRow(rows.length * 2);
  };

  return (
    <div className="listedit" ref={box}>
      {rows.length > 0 && (
        <div className="listedit__row listedit__row--head" aria-hidden="true">
          <span />
          <span>Name</span>
          <span>Value</span>
          <span />
        </div>
      )}
      {rows.map((row, i) => (
        <div className="listedit__row listedit__row--spec" key={i} {...rowProps(i)}>
          {handle(i)}
          <input value={row.label} placeholder="e.g. Material" aria-label={`Specification ${i + 1} name`} onChange={(e) => update(i, "label", e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
          <input
            value={row.value}
            placeholder="e.g. Handmade paper"
            aria-label={`Specification ${i + 1} value`}
            onChange={(e) => update(i, "value", e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (i === rows.length - 1) add();
              }
            }}
          />
          <button type="button" className="icb icb--danger" onClick={() => onChange(rows.filter((_, n) => n !== i))} aria-label={`Remove specification ${i + 1}`} title="Remove">
            <FiX aria-hidden="true" />
          </button>
        </div>
      ))}
      <button type="button" className="btn btn--sm btn--outline listedit__add" onClick={add}>
        <FiPlus aria-hidden="true" /> Add specification
      </button>
      {error && <div className="field__error">{error}</div>}
    </div>
  );
}

// Rows of { label, value }; older data stored a plain object
export const toSpecRows = (specs) =>
  Array.isArray(specs)
    ? specs.map((r) => ({ label: r.label || "", value: r.value || "" }))
    : Object.entries(specs || {}).map(([label, value]) => ({ label, value: String(value) }));
