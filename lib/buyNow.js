// "Buy now" checks out a single product without touching the cart. It lives in sessionStorage
// so a refresh or the PhonePe round trip keeps it, and closing the tab drops it.
const ITEM_KEY = "Digi Art’s Store_buy_now";
const ORDER_KEY = "Digi Art’s Store_buy_now_order";

const read = (key) => {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null");
  } catch {
    return null;
  }
};

export const BUY_NOW_PATH = "/checkout?mode=buy-now";
export const isBuyNowUrl = () => new URLSearchParams(window.location.search).get("mode") === "buy-now";

export const startBuyNow = (item) => sessionStorage.setItem(ITEM_KEY, JSON.stringify(item));
export const readBuyNow = () => read(ITEM_KEY);
export const saveBuyNow = (item) => (item ? startBuyNow(item) : sessionStorage.removeItem(ITEM_KEY));

export const markBuyNowOrder = (orderNumber) => sessionStorage.setItem(ORDER_KEY, JSON.stringify(String(orderNumber)));
export const isBuyNowOrder = (orderNumber) => read(ORDER_KEY) === String(orderNumber);

export const endBuyNow = () => {
  sessionStorage.removeItem(ITEM_KEY);
  sessionStorage.removeItem(ORDER_KEY);
};
