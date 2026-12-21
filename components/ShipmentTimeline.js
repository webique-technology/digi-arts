"use client";
import { formatDeliveryDate } from "@/lib/delivery";

// Courier tracking events, newest first. renderExtra(event) adds per-event content (admin proof images).
export default function ShipmentTimeline({ tracking, renderExtra }) {
  if (!tracking) return null;
  if (!tracking.found) {
    return (
      <p className="shiptrack__empty">
        The courier has no scans for this AWB yet{tracking.message ? ` (${tracking.message})` : ""}. Tracking usually appears within a day of pickup.
      </p>
    );
  }
  const events = [...(tracking.events || [])].reverse();
  const loc = tracking.last_location;
  const tone = tracking.delivered ? "delivered" : tracking.returned ? "returned" : "transit";

  return (
    <div className="shiptrack">
      <p className={`shiptrack__status shiptrack__status--${tone}`}>{tracking.status || "In transit"}</p>
      <p className="shiptrack__route">
        {[tracking.from, tracking.to].filter(Boolean).join(" → ")}
        {tracking.booked_on && <> · Booked {tracking.booked_on}</>}
      </p>
      {tracking.etd && !tracking.delivered && (
        <p className="shiptrack__eta">Expected delivery: <strong>{formatDeliveryDate(tracking.etd)}</strong></p>
      )}
      {events.length > 0 && (
        <ol className="shiptrack__events">
          {events.map((e, n) => (
            <li key={n} className={n === 0 ? "is-latest" : ""}>
              <span className="shiptrack__desc">{e.description || e.kind}</span>
              <small>
                {[e.date, e.time].filter(Boolean).join(" ")}
                {e.location && <> · {e.location}</>}
                {e.kind && e.description && <> · {e.kind}</>}
                {e.receiver && <> · Received by {e.receiver}</>}
              </small>
              {renderExtra?.(e)}
            </li>
          ))}
        </ol>
      )}
      {loc?.branch && (
        <p className="shiptrack__branch">
          <strong>{loc.branch}</strong>
          {loc.address && <><br />{loc.address}</>}
          {loc.contact && <><br />Ph: {loc.contact}</>}
        </p>
      )}
    </div>
  );
}
