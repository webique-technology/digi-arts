"use client";

import { useState } from "react";
import { FiAlertCircle, FiCheck, FiChevronDown, FiExternalLink, FiHome, FiPackage, FiTruck } from "react-icons/fi";
import CopyText from "@/components/admin/CopyText";
import { formatDeliveryDate } from "@/lib/delivery";
import { useOrderTracking } from "@/lib/orders";

const OFD = /out for delivery|\bofd\b/i;
const PREVIEW = 3;

const TONES = [
  ["#e8f3ea", "#1d6b3a"],
  ["#e7f0fb", "#1f5596"],
  ["#fdeeea", "#a83a25"],
  ["#f3ecfb", "#6a3fa0"],
  ["#fff4e0", "#7a5200"],
  ["#e6f4f4", "#1d6466"],
];

const tone = (name = "") => TONES[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length];
const initials = (name = "") =>
  name.replace(/\b(surface|air|express|standard|lite|reverse)\b/gi, "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const short = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");
const dayMonth = (d) => formatDeliveryDate(d).replace(/^[A-Za-z]{3}, /, "");
const hhmm = (t = "") => (/^\d{1,2}:\d{2}/.test(t) ? t.slice(0, 5) : t);
const text = (e) => e.description || e.kind || "Update";

function groupByDay(events) {
  const days = [];
  events.forEach((e) => {
    const last = days[days.length - 1];
    if (last && last.date === e.date) last.events.push(e);
    else days.push({ date: e.date, events: [e] });
  });
  return days;
}

export default function OrderTrackingCard({ order }) {
  const { loading, data, error } = useOrderTracking(order.number, Boolean(order.awb));
  const [showAll, setShowAll] = useState(false);

  const shipment = data?.shipment;
  const tracking = shipment?.tracking;
  const status = data?.status || order.rawStatus;
  const events = tracking?.found ? [...(tracking.events || [])].reverse() : [];
  const ofdEvent = events.find((e) => OFD.test(`${e.kind} ${e.description}`));
  const cancelled = status === "cancelled";
  const shipCancelled = !cancelled && /cancel/i.test(tracking?.status || "");
  const delivered = status === "delivered" || Boolean(tracking?.delivered);
  const returned = Boolean(tracking?.returned);
  const shipped = Boolean(order.awb) || status === "shipped" || delivered;
  const etd = (tracking?.found && tracking.etd) || shipment?.etd || order.etd;
  const reached = delivered ? 3 : ofdEvent ? 2 : shipped ? 1 : 0;

  const steps = [
    { label: "Ordered", icon: FiCheck, date: short(order.createdAt) },
    { label: "Shipped", icon: FiPackage, date: short(shipment?.shipped_at || order.shippedAt) },
    { label: "Out for delivery", icon: FiTruck, date: ofdEvent ? dayMonth(ofdEvent.date) : "" },
    {
      label: "Delivered",
      icon: FiHome,
      date: delivered ? short(shipment?.delivered_at || order.deliveredAt) : etd ? `By ${dayMonth(etd)}` : "",
    },
  ];

  const pill = cancelled
    ? ["Cancelled", "bad"]
    : shipCancelled
      ? ["Shipment cancelled", "bad"]
    : returned
      ? ["Returned", "muted"]
      : delivered
        ? ["Delivered", "good"]
        : ofdEvent
          ? ["Out for delivery", "accent"]
          : shipped
            ? ["In transit", "accent"]
            : ["Preparing", "info"];

  let heroLabel = "Status";
  let heroValue = "We're preparing your order";
  if (cancelled) heroValue = "This order was cancelled";
  else if (shipCancelled) heroValue = "Shipment cancelled";
  else if (delivered) [heroLabel, heroValue] = ["Delivered", formatDeliveryDate(shipment?.delivered_at || order.deliveredAt) || "Delivered"];
  else if (etd) [heroLabel, heroValue] = [ofdEvent ? "Arriving today" : "Arriving", formatDeliveryDate(etd)];
  else if (shipped) heroValue = "On its way";

  const [latest, ...older] = events;
  const visible = showAll ? older : older.slice(0, PREVIEW);
  const [bg, fg] = tone(order.courier);
  const route = [tracking?.from, tracking?.to].filter(Boolean).join(" → ");

  return (
    <section className="otrack" aria-labelledby="otrack-title">
      <div className="otrack__hero">
        <div>
          <p id="otrack-title" className="otrack__hero-label">{heroLabel}</p>
          <p className="otrack__hero-value">{heroValue}</p>
        </div>
        <span className={`otrack__pill otrack__pill--${pill[1]}`}>
          {pill[1] === "accent" && <FiTruck aria-hidden="true" />}
          {pill[1] === "bad" && <FiAlertCircle aria-hidden="true" />}
          {pill[0]}
        </span>
      </div>

      {(cancelled || shipCancelled) && (
        <p className="otrack__notice" role="status">
          <FiAlertCircle aria-hidden="true" />
          <span>
            {cancelled
              ? "This order was cancelled. If you paid online, your refund goes back to the original payment method."
              : "The courier shipment for this order was cancelled. We'll share new tracking details if it is shipped again. Reach out on WhatsApp if you have questions."}
          </span>
        </p>
      )}

      {!cancelled && !shipCancelled && (
        <ol className="otrack__steps" style={{ "--otrack-progress": reached / 3 }}>
          {steps.map((s, i) => {
            const state = i <= reached ? "done" : i === reached + 1 ? "now" : "todo";
            const Icon = state === "done" ? FiCheck : s.icon;
            return (
              <li key={s.label} className={`otrack__step is-${state}`} aria-current={state === "now" ? "step" : undefined}>
                <span className="otrack__step-dot"><Icon aria-hidden="true" /></span>
                <b>{s.label}</b>
                <span>{s.date || "\u00a0"}</span>
              </li>
            );
          })}
        </ol>
      )}

      {order.awb && (
        <div className={`otrack__courier${shipCancelled ? " is-cancelled" : ""}`}>
          <span className="otrack__avatar" style={{ background: bg, color: fg }} aria-hidden="true">
            {initials(order.courier)}
          </span>
          <div className="otrack__courier-main">
            <p className="otrack__courier-name">{order.courier || "Courier"}</p>
            <p className="otrack__courier-meta">
              AWB <CopyText value={order.awb} label="AWB number" />
              {route && <span>· {route}</span>}
            </p>
          </div>
          {order.provider === "shiprocket" && (
            <a className="otrack__ext" href={`https://shiprocket.co/tracking/${encodeURIComponent(order.awb)}`} target="_blank" rel="noopener noreferrer">
              Track on courier site <FiExternalLink aria-hidden="true" />
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          )}
        </div>
      )}

      {!cancelled && (
        <div className="otrack__updates" aria-live="polite">
          {loading && <p className="otrack__empty">Checking with the courier…</p>}
          {!loading && !order.awb && (
            <p className="otrack__empty">We&apos;re getting your order ready. Tracking shows up here once it ships.</p>
          )}
          {!loading && order.awb && !latest && (
            <p className="otrack__empty">
              {delivered ? "Your order has been delivered." : "Packed and waiting for the courier to pick it up. Updates usually appear within a day."}
            </p>
          )}
          {!loading && error && <p className="otrack__error">{error}</p>}

          {!loading && latest && (
            <>
              <p className="otrack__label">Latest update</p>
              <div className="otrack__latest">
                <span className="otrack__latest-dot" aria-hidden="true" />
                <div>
                  <p className="otrack__ev-title">{text(latest)}</p>
                  <p className="otrack__ev-meta">
                    {[latest.location, [formatDeliveryDate(latest.date), hhmm(latest.time)].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>

              {older.length > 0 && (
                <div className="otrack__history">
                  {groupByDay(visible).map((day) => (
                    <div key={day.date || "unknown"}>
                      <p className="otrack__day">{formatDeliveryDate(day.date) || "Earlier"}</p>
                      <ol className="otrack__events">
                        {day.events.map((e, n) => (
                          <li key={n}>
                            <p className="otrack__ev-title otrack__ev-title--sm">{text(e)}</p>
                            <p className="otrack__ev-meta">{[e.location, hhmm(e.time)].filter(Boolean).join(" · ")}</p>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                  {older.length > PREVIEW && (
                    <button type="button" className="account-btn account-btn--outline otrack__more" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
                      {showAll ? "Show fewer updates" : `Show all ${events.length} updates`}
                      <FiChevronDown aria-hidden="true" className={showAll ? "is-up" : ""} />
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
