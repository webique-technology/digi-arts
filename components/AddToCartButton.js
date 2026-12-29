
"use client";

import { useCart } from "./CartProvider";
import { BagIcon } from "./Icons";
import { TEST_IDS } from "./testIds";
import { IoCartOutline } from "react-icons/io5";
import { trackMetaEvent } from "@/lib/metaPixel";
import { finalPrice, quantityLineTotal } from "@/lib/utils";

export default function AddToCartButton({
  product,
  qty = 1,
  icon = true,
  className = "primary-btn",
  preview = false,
  text = true,
}) {
  const { add } = useCart();

  const soldOut =
    product?.stock != null && Number(product.stock) <= 0;

  const disabled = soldOut;

  const buttonText = text
    ? soldOut
      ? "Out of stock"
      : "Add to cart"
    : null;

  const handleAddToCart = () => {
    if (soldOut) return;

    // Existing cart functionality
    add(product, qty, { preview });

    // Track only real storefront products, not demo products
    if (!preview) {
      const productPrice = Number(finalPrice(product)) || 0;
      const quantity = Number(qty) || 1;

      trackMetaEvent("AddToCart", {
        content_ids: [String(product.id)],
        content_type: "product",
        contents: [
          {
            id: String(product.id),
            quantity,
          },
        ],
        value: quantityLineTotal(productPrice, quantity),
        currency: "INR",
      });
    }
  };

  return (
    <button
      type="button"
      className={`button d-flex align-items-center justify-content-center fw-semibold gap-2 ${className}`}
      disabled={disabled}
      onClick={handleAddToCart}
      aria-label={
        preview
          ? `Add demo product ${product?.title} to cart`
          : soldOut
            ? "Out of stock"
            : `Add ${product?.title || "item"} to cart`
      }
      data-testid={TEST_IDS?.addToCart(product?.id ?? product?.slug)}
    >
      {icon && <IoCartOutline className="h3 m-0" />}
      {buttonText}
    </button>
  );
}
