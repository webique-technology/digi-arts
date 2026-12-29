import { apiUrl } from "@/lib/api";

// Also sent by our server through the Conversions API. Purchase is not here: the server sends it itself on payment.
const SERVER_EVENTS = new Set(["ViewContent", "AddToCart", "InitiateCheckout", "AddPaymentInfo"]);

// items: [{ id, qty }]
export const metaItems = (items) => ({
  content_ids: items.map((i) => String(i.id)),
  content_type: "product",
  contents: items.map((i) => ({ id: String(i.id), quantity: Number(i.qty) || 1 })),
  num_items: items.reduce((n, i) => n + (Number(i.qty) || 1), 0),
});

// Pixel and server copies share the event id, so Meta counts them once
export const trackMetaEvent = (eventName, params = {}, eventId = null) => {
  if (typeof window === "undefined") return;
  const id = eventId || crypto.randomUUID();

  if (typeof window.fbq === "function") window.fbq("track", eventName, params, { eventID: id });

  if (SERVER_EVENTS.has(eventName)) {
    // keepalive: AddPaymentInfo fires just before the page leaves for PhonePe
    fetch(apiUrl("/events"), {
      method: "POST",
      credentials: "include",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: eventName,
        event_id: id,
        url: window.location.href,
        contents: params.contents,
        value: params.value,
      }),
    }).catch(() => {});
  }
};
