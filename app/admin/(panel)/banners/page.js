"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiArrowDown, FiArrowUp, FiEdit2, FiTrash2 } from "react-icons/fi";
import { useCallback, useEffect, useRef, useState } from "react";
import { adminFetch } from "@/lib/api";
import { smallImage } from "@/lib/images";
import { useAdmin } from "@/components/admin/AdminProvider";
import ConfirmModal from "@/components/admin/ConfirmModal";
import { PLACEMENTS, placementOf } from "@/components/admin/BannerForm";

// Dates are stored as calendar days in UTC
const fmtDay = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

const schedule = (r, now) => {
  if (r.start_date && new Date(r.start_date) > now)
    return { cls: "badge--warn", text: `Scheduled · starts ${fmtDay(r.start_date)}` };
  if (r.end_date && new Date(r.end_date) < now) return { cls: "badge--off", text: "Expired" };
  return { cls: "badge--ok", text: r.end_date ? `Live · ends ${fmtDay(r.end_date)}` : "Live" };
};

export default function AdminBanners({ searchParams }) {
  const router = useRouter();
  const { toast, onError } = useAdmin();
  const [tab, setTab] = useState(placementOf(searchParams?.placement).value);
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
    setSt({ loading: true, rows: [] });
    router.replace(`/admin/banners?placement=${value}`, { scroll: false });
  };

  const toggle = async (row) => {
    try {
      await adminFetch(`/admin/banners/${row.id}`, {
        method: "PATCH",
        body: { status: Number(row.status) ? 0 : 1 },
      });
      load();
    } catch (e) {
      onError(e);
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

  return (
    <div className="panel">
      <div className="panel__head">
        <h1>Banners</h1>
        <Link href={`/admin/banners/new?placement=${tab}`} className="btn btn--sm">
          + Add banner
        </Link>
      </div>
      <div className="tabs" role="tablist">
        {PLACEMENTS.map((x) => (
          <button
            key={x.value}
            role="tab"
            aria-selected={tab === x.value}
            className={tab === x.value ? "is-active" : ""}
            onClick={() => switchTab(x.value)}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="bannerlist__bar">
        <span>{p.hint}</span>
        {!st.loading &&
          (p.limit ? (
            <span className={`badge ${active >= p.limit ? "badge--warn" : "badge--ok"}`}>
              {active} of {p.limit} active
            </span>
          ) : (
            <span className="badge badge--ok">{active} active</span>
          ))}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Order</th>
              <th className="table__media">Preview</th>
              <th>Title</th>
              <th>Schedule</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {st.loading ? (
              <tr>
                <td colSpan={6}>Loading…</td>
              </tr>
            ) : !st.rows.length ? (
              <tr>
                <td colSpan={6}>No {p.label.toLowerCase()} banners yet.</td>
              </tr>
            ) : (
              st.rows.map((r, i) => {
                const sch = schedule(r, now);
                return (
                  <tr key={r.id}>
                    <td>
                      <div className="bannerlist__order">
                        <button
                          className="iconbtn"
                          onClick={() => move(i, -1)}
                          disabled={moving || i === 0}
                          aria-label={`Move ${r.title || "banner"} up`}
                          title="Move up"
                        >
                          <FiArrowUp aria-hidden="true" />
                        </button>
                        <button
                          className="iconbtn"
                          onClick={() => move(i, 1)}
                          disabled={moving || i === st.rows.length - 1}
                          aria-label={`Move ${r.title || "banner"} down`}
                          title="Move down"
                        >
                          <FiArrowDown aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                    <td className="table__media">
                      <img
                        className="bannerlist__thumb"
                        src={smallImage(r.image_desktop, r.image_desktop_variants)}
                        alt=""
                        style={{ aspectRatio: p.aspect, width: tab === "bestseller_side" ? 72 : 120 }}
                      />
                    </td>
                    <td>
                      {r.title}
                      {r.link_url && <small className="bannerlist__link">{r.link_url}</small>}
                    </td>
                    <td>
                      <span className={`badge ${sch.cls}`}>{sch.text}</span>
                    </td>
                    <td>
                      <button
                        className={`badge ${Number(r.status) ? "badge--ok" : "badge--off"}`}
                        style={{ border: 0, cursor: "pointer" }}
                        onClick={() => toggle(r)}
                      >
                        {Number(r.status) ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td>
                      <div className="table__actions">
                        <Link
                          className="iconbtn"
                          href={`/admin/banners/${r.id}`}
                          data-row-open
                          aria-label={`Edit ${r.title || "banner"}`}
                          title="Edit"
                        >
                          <FiEdit2 aria-hidden="true" />
                        </Link>
                        <button
                          className="iconbtn iconbtn--danger"
                          onClick={() => setDel(r)}
                          aria-label={`Delete ${r.title || "banner"}`}
                          title="Delete"
                        >
                          <FiTrash2 aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <ConfirmModal
        open={!!del}
        message={`Delete banner “${del?.title}”?`}
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDel(null)}
      />
    </div>
  );
}
