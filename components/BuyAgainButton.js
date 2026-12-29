"use client";

import { FiRotateCcw } from "react-icons/fi";
import { useCart } from "./CartProvider";
import { metaItems, trackMetaEvent } from "@/lib/metaPixel";

// Adds the order's items back to the cart at their order price; checkout re-prices them from the live catalogue
export default function BuyAgainButton({ items, className = "account-btn account-btn--outline" }) {
  const { add } = useCart();
  const available = (items || []).filter((i) => i.productId);
  if (!available.length) return null;

  const unitPrice = (i) => i.unitPrice ?? i.price / (i.qty || 1);

  const buyAgain = () => {
    available.forEach((i, n) =>
      add(
        { id: i.productId, title: i.name, price: unitPrice(i), primary_image: i.image },
        i.qty || 1,
        { openDrawer: n === available.length - 1 },
      ),
    );
    trackMetaEvent("AddToCart", {
      ...metaItems(available.map((i) => ({ id: i.productId, qty: i.qty }))),
      value: Math.round(available.reduce((n, i) => n + unitPrice(i) * (i.qty || 1), 0) * 100) / 100,
      currency: "INR",
    });
  };

  return (
    <button type="button" className={className} onClick={buyAgain}>
      <FiRotateCcw aria-hidden="true" /> Buy again
    </button>
  );
}
