// "Rs. 349.00" like the reference site
export const formatPrice = (n) =>
  `Rs. ${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
export const stripHtml = (s = "") =>
  String(s)
    .replace(/<[^>]*>/g, " ")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENTITIES[e])
    .replace(/\s+/g, " ")
    .trim();
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Older product descriptions are plain text; newer ones are sanitized HTML from the admin editor
export const descriptionHtml = (s = "") => {
  const text = String(s).trim();
  if (!text || /<\/?(p|br|h[2-4]|ul|ol|li|strong|b|em|i|u|a|blockquote|div|span)\b[^>]*>/i.test(text)) return text;
  return text
    .split(/\n{2,}/)
    .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br>")}</p>`)
    .join("");
};
export const truncate = (s = "", n = 160) =>
  s.length > n ? s.slice(0, n - 1) + "…" : s;
export const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://digiarts.co.in";
export const isOnSale = (p) =>
  p.sale_price != null && Number(p.sale_price) < Number(p.price);
export const finalPrice = (p) => (isOnSale(p) ? p.sale_price : p.price);
export const BULK_PRICE_TIERS = [
  { qty: 1, discount: 0, label: "1 Set", note: "Standard price" },
  { qty: 5, discount: 5, label: "5 Sets", note: "Save 5%" },
  { qty: 10, discount: 10, label: "10 Sets", note: "Save 10%" },
  { qty: 30, discount: 20, label: "30 Sets", note: "Save 20%" },
  { qty: 50, discount: 25, label: "50 Sets", note: "Save 25%" },
];
export const quantityDiscount = (qty) =>
  BULK_PRICE_TIERS.reduce(
    (active, tier) => (qty >= tier.qty ? tier.discount : active),
    0,
  );
export const quantityUnitPrice = (price, qty) =>
  Math.round(
    (((Number(price) || 0) * (100 - quantityDiscount(qty))) / 100) * 100,
  ) / 100;
export const quantityLineTotal = (price, qty) =>
  Math.round(quantityUnitPrice(price, qty) * qty * 100) / 100;

// Mirrors the server's rule for display; cfg comes from useShipping()
export const shippingFor = (subtotal, cfg) => {
  if (subtotal === 0 || cfg.mode === "free") return 0;
  if (cfg.mode === "free_above" && subtotal >= cfg.free_above) return 0;
  return cfg.flat_rate;
};
export const onlyDigits = (s = "") => String(s).replace(/\D/g, "");

// "₹1,999" (no decimals when whole) used in the checkout sheet
export const rupee = (n) => {
  const v = Number(n) || 0;
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
