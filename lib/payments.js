const ATTEMPT_KEY = "digi_arts_checkout_attempt";
const ORDER_TOKENS_KEY = "digi_arts_order_tokens";

const read = (k, fallback) => {
  try {
    return JSON.parse(sessionStorage.getItem(k) || "null") ?? fallback;
  } catch {
    return fallback;
  }
};

const fingerprint = (payload) => JSON.stringify(payload);

// One idempotency key per distinct checkout submission: double clicks and network retries reuse it,
// any change to the cart, address or payment method gets a fresh one.
export function idempotencyKeyFor(payload) {
  const fp = fingerprint(payload);
  const saved = read(ATTEMPT_KEY, null);
  if (saved?.fp === fp && saved.key) return saved.key;
  const key = crypto.randomUUID().replace(/-/g, "");
  sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify({ fp, key }));
  return key;
}

export const resetCheckoutAttempt = () => sessionStorage.removeItem(ATTEMPT_KEY);

export function saveOrderToken(orderNumber, token) {
  const all = read(ORDER_TOKENS_KEY, {});
  all[orderNumber] = token;
  sessionStorage.setItem(ORDER_TOKENS_KEY, JSON.stringify(all));
}

export const orderToken = (orderNumber) => read(ORDER_TOKENS_KEY, {})[orderNumber] || "";

export function forgetOrderToken(orderNumber) {
  const all = read(ORDER_TOKENS_KEY, {});
  delete all[orderNumber];
  sessionStorage.setItem(ORDER_TOKENS_KEY, JSON.stringify(all));
}

// Only ever send the shopper to PhonePe's own pay page
export function isPhonePePayPage(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (u.hostname === "phonepe.com" || u.hostname.endsWith(".phonepe.com"));
  } catch {
    return false;
  }
}
