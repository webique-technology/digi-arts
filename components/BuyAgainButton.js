"use client";

import { FiRotateCcw } from "react-icons/fi";
import { useCart } from "./CartProvider";

// Adds the order's items back to the cart at their order price; checkout re-prices them from the live catalogue
export default function BuyAgainButton({ items, className = "account-btn account-btn--outline" }) {
  const { add } = useCart();
  const available = (items || []).filter((i) => i.productId);
  if (!available.length) return null;

  const buyAgain = () => {
    available.forEach((i, n) =>
      add(
        { id: i.productId, title: i.name, price: i.unitPrice ?? i.price / (i.qty || 1), primary_image: i.image },
        i.qty || 1,
        { openDrawer: n === available.length - 1 },
      ),
    );
  };

  return (
    <button type="button" className={className} onClick={buyAgain}>
      <FiRotateCcw aria-hidden="true" /> Buy again
    </button>
  );
}
