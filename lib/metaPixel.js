
export const trackMetaEvent = (eventName, params = {}, eventId = null) => {
  if (typeof window === "undefined") return;

  if (typeof window.fbq !== "function") {
    console.warn("Meta Pixel is not initialized");
    return;
  }

  if (eventId) {
    window.fbq("track", eventName, params, {
      eventID: eventId,
    });
  } else {
    window.fbq("track", eventName, params);
  }
};
