"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiCalendar, FiChevronLeft, FiChevronRight, FiEdit2, FiLink, FiPlus, FiTrash2, FiUpload } from "react-icons/fi";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { adminFetch } from "@/lib/api";
import { smallImage } from "@/lib/images";
import { useAdmin } from "@/components/admin/AdminProvider";
import ConfirmModal from "@/components/admin/ConfirmModal";
import { PLACEMENTS, placementOf } from "@/components/admin/BannerForm";

// Dates are stored as calendar days in UTC
const fmtDay = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

const schedule = (r, now) => {
  if (!Number(r.status)) return { cls: "spill--off", label: "Inactive", text: r.end_date ? `Until ${fmtDay(r.end_date)}` : "Always on when active" };
  if (r.start_date && new Date(r.start_date) > now)
    return { cls: "spill--confirmed", label: "Scheduled", text: `Starts ${fmtDay(r.start_date)}${r.end_date ? ` · ends ${fmtDay(r.end_date)}` : ""}` };
  if (r.end_date && new Date(r.end_date) < now) return { cls: "spill--off", label: "Expired", text: `Ended ${fmtDay(r.end_date)}` };
  return { cls: "spill--ok", label: "Live", text: r.end_date ? `Live until ${fmtDay(r.end_date)}` : "Always on" };
};

export default function AdminBanners({ searchParams }) {
  const router = useRouter();
  const { toast, onError } = useAdmin();
  const { placement } = use(searchParams);
  const [tab, setTab] = useState(placementOf(placement).value);
  const [st, setSt] = useState({ loading: true, rows: [] });
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const request = useRef(0);
  const p = placementOf(tab);

  const load = useCallback(async () => {
    const id = ++request.current;
    try {
      const r = await adminFetch(`/admin/banners?placement=${tab}`);
      if (id === request.current) setSt({ loading: false, rows: r.data || [] });
    } catch (e) {
      onError(e);
      setSt((s) => ({ ...s, loading: false }));
    }
  }, [tab, onError]);
  useEffect(() => {
    load();
  }, [load]);

  const switchTab = (value) => {
    if (value === tab) return;
    setTab(value);
    setSt((s) => ({ ...s, loading: true }));
    router.replace(`/admin/banners?placement=${value}`, { scroll: false });
  };

  const toggle = async (row) => {
    setSt((s) => ({ ...s, rows: s.rows.map((r) => (r.id === row.id ? { ...r, status: Number(row.status) ? 0 : 1 } : r)) }));
    try {
      await adminFetch(`/admin/banners/${row.id}`, {
        method: "PATCH",
        body: { status: Number(row.status) ? 0 : 1 },
      });
    } catch (e) {
      onError(e);
      load();
    }
  };
  const move = async (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= st.rows.length) return;
    const rows = [...st.rows];
    [rows[i], rows[j]] = [rows[j], rows[i]];
    setSt((s) => ({ ...s, rows }));
    setMoving(true);
    try {
      await adminFetch("/admin/banners/reorder", {
        method: "POST",
        body: { ids: rows.map((r) => r.id) },
      });
    } catch (e) {
      onError(e);
    } finally {
      setMoving(false);
      load();
    }
  };
  const confirmDelete = async () => {
    setBusy(true);
    try {
      await adminFetch(`/admin/banners/${del.id}`, { method: "DELETE" });
      toast("Banner deleted");
      setDel(null);
      load();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const now = new Date();
  const active = st.rows.filter((r) => Number(r.status)).length;

  const live = st.rows.filter((r) => schedule(r, now).label === "Live").length;

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Banners</h1>
          <p className="panel__sub">{p.hint}</p>
        </div>
        <div className="pagehead__tools">
          <div className="tabs" role="tablist">
            {PLACEMENTS.map((x) => (
              <button key={x.value} role="tab" aria-selected={tab === x.value} className={tab === x.value ? "is-active" : ""} onClick={() => switchTab(x.value)}>
                {x.label}
              </button>
            ))}
          </div>
          <Link href={`/admin/banners/new?placement=${tab}`} className="btn"><FiPlus aria-hidden="true" />Add banner</Link>
        </div>
      </div>

      {!st.loading && (
        <p className="bgrid__summary">
          <span className={`spill ${p.limit && active > p.limit ? "spill--low" : "spill--ok"}`}>{p.limit ? `${active} of ${p.limit} active` : `${active} active`}</span>
          {live !== active && <span className="spill spill--off">{live} live right now</span>}
          {p.limit && active > p.limit && <small>Only the first {p.limit} active banners are shown.</small>}
        </p>
      )}

      <div className={`bgrid${tab === "bestseller_side" ? " bgrid--tall" : ""}${st.loading && st.rows.length ? " is-refreshing" : ""}`} aria-busy={st.loading}>
        {st.loading && !st.rows.length ? <p className="panel__sub">Loading…</p> : st.rows.map((r, i) => {
          const sch = schedule(r, now);
          const on = !!Number(r.status);
          const name = r.title || "Untitled banner";
          return (
            <article key={r.id} className={`bcard${on ? "" : " is-off"}`}>
              <Link href={`/admin/banners/${r.id}`} className="bcard__media" aria-label={`Edit ${name}`}>
                <img src={smallImage(r.image_desktop, r.image_desktop_variants)} alt="" />
                <span className="bcard__pos">#{i + 1}</span>
                {r.image_mobile && <img className="bcard__mobile" src={smallImage(r.image_mobile, r.image_mobile_variants)} alt="" title="Mobile image" />}
              </Link>
              <div className="bcard__body">
                <div className="bcard__title">
                  <strong>{name}</strong>
                  <span className={`spill ${sch.cls}`}>{sch.label}</span>
                </div>
                <span className="bcard__meta"><FiCalendar aria-hidden="true" />{sch.text}</span>
                {r.link_url && <span className="bcard__meta"><FiLink aria-hidden="true" />{r.link_url}</span>}
                <div className="bcard__foot">
                  <span className="bcard__order">
                    <button className="icb" onClick={() => move(i, -1)} disabled={moving || i === 0} aria-label={`Move ${name} earlier`} title="Move earlier"><FiChevronLeft aria-hidden="true" /></button>
                    <button className="icb" onClick={() => move(i, 1)} disabled={moving || i === st.rows.length - 1} aria-label={`Move ${name} later`} title="Move later"><FiChevronRight aria-hidden="true" /></button>
                  </span>
                  <span className="bcard__actions">
                    <button role="switch" aria-checked={on} className="switch" onClick={() => toggle(r)} aria-label={`${name} is ${on ? "active" : "inactive"}`} title={on ? "Active" : "Inactive"}><span /></button>
                    <Link className="icb" href={`/admin/banners/${r.id}`} aria-label={`Edit ${name}`} title="Edit"><FiEdit2 aria-hidden="true" /></Link>
                    <button className="icb icb--danger" onClick={() => setDel(r)} aria-label={`Delete ${name}`} title="Delete"><FiTrash2 aria-hidden="true" /></button>
                  </span>
                </div>
              </div>
            </article>
          );
        })}
        {!(st.loading && !st.rows.length) && (
          <Link href={`/admin/banners/new?placement=${tab}`} className="bcard bcard--add">
            <FiUpload aria-hidden="true" />
            <strong>Add banner</strong>
            <span>Desktop {p.desktop.join("×")} · mobile {p.mobile.join("×")}</span>
          </Link>
        )}
      </div>
      <ConfirmModal
        open={!!del}
        message={`Delete banner “${del?.title || "Untitled banner"}”?`}
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDel(null)}
      />
    </div>
  );
}
