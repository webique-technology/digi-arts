"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FiMinus, FiPlus } from "react-icons/fi";
import Link from 'next/link';
import { toCartItem } from "./CartProvider";
import { startBuyNow, BUY_NOW_PATH } from "@/lib/buyNow";
import AddToCartButton from "./AddToCartButton";
import DeliveryCheck from "./DeliveryCheck";
import useShipping from "@/lib/useShipping";
import { rupee, shippingFor, quantityLineTotal } from "@/lib/utils";

export default function ProductBuyBox({
  product,
  price,
  inStock = true,
  preview = false,
}) {
  const [quantity, setQuantity] = useState(1);
  const [size, setSize] = useState("free"); // 1. Added missing state
  const router = useRouter();
  const ship = useShipping();
  const lineTotal = quantityLineTotal(Number(price) || 0, quantity);
  const delivery = shippingFor(lineTotal, ship);

  const isSoldOut =
    !inStock || (product?.stock != null && Number(product.stock) <= 0);

  const maxQty = Math.max(1, Math.min(99, product?.stock != null ? Number(product.stock) : 99));
  const step = (d) => setQuantity((q) => Math.min(maxQty, Math.max(1, q + d)));

  const handleBuyNow = () => {
    if (isSoldOut || preview) return;
    startBuyNow(toCartItem({ ...product, selectedSize: size }, quantity));
    router.push(BUY_NOW_PATH);
  };

  return (
    <div className="card border rounded-3 p-3 shadow-sm bg-white buybox-sticky">
      <div className="fs-3 fw-bold text-dark mb-1">
        ₹{Number(price).toLocaleString("en-IN")}
      </div>

      {!isSoldOut ? (
        <span className="text-success fw-bold small d-block mb-3">
          ● In Stock
        </span>
      ) : (
        <span className="text-danger fw-bold small d-block mb-3">
          ● Currently Out of Stock
        </span>
      )}

      {/* Quantity Select */}
      <div className="mb-3">
        <label
          className="form-label small text-muted mb-1"
          htmlFor="buybox-quantity"
        >
          Quantity:
        </label>
        <select
          id="buybox-quantity"
          className="form-select form-select-sm"
          value={quantity}
          disabled={isSoldOut}
          onChange={(e) => setQuantity(Number(e.target.value))}
        >
          <option value={1}>1 piece</option>
          <option value={2}>2 pieces</option>
          <option value={5}>5 pieces (Bulk)</option>
          <option value={10}>10 pieces</option>
        </select>
      </div>

      {ship.ready && (
        <div className="delivery-info-row">
          <i className="bi bi-truck" aria-hidden="true"></i>
          <div className="delivery-info-content">
            <span className="delivery-info-title">
              {delivery === 0 ? "Free delivery" : "Delivery"}
            </span>
            {ship.mode === "free_above" && delivery > 0 && (
              <small className="d-block text-muted">
                Free on orders of {rupee(ship.free_above)} or more
              </small>
            )}
          </div>
          <span className="delivery-info-price">
            {delivery === 0 ? "Free" : rupee(delivery)}
          </span>
        </div>
      )}

      <DeliveryCheck />

      {/* Size Select */}
      {/* <div className="mb-3">
        <label
          className="form-label small text-muted mb-1"
          htmlFor="buybox-size"
        >
          Size:
        </label>
        <select
          id="buybox-size"
          className="form-select form-select-sm"
          value={size}
          disabled={isSoldOut}
          onChange={(e) => setSize(e.target.value)}
        >
          <option value="free">Free</option>
          <option value="standard">Standard</option>
          <option value="medium">Medium</option>
        </select>
      </div> */}

      {/* Buttons: AddToCartButton + Buy Now */}
      <div className="row g-2 mb-3">
        <div className="col-12 col-sm-6">
          <AddToCartButton
            product={{ ...product, selectedSize: size }}
            qty={quantity}
            icon={false}
            preview={preview}
            className="w-100 py-2 shadow-sm secondary-btn"
          />
        </div>

        <div className="col-12 col-sm-6">
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={isSoldOut}
            className="button primary-btn fw-bold py-2 shadow-sm w-100"
          >
            Buy Now
          </button>
        </div>
      </div>
      <div className="row g-2 mb-3">
        <div className="col-12 col-sm-12">

<Link
  href={`/bulk-order?product=${encodeURIComponent(product.slug)}`}
  className="button fifth-btn fw-bold py-2 shadow-sm w-100"
>
  Bulk Order Enquiry
</Link>
        </div>
      </div>

      <div className="pbar-spacer d-md-none" aria-hidden="true" />
      <div className="pbar d-md-none" role="region" aria-label="Buy this product">
        <div className="pbar__qty">
          <button type="button" onClick={() => step(-1)} disabled={isSoldOut || quantity <= 1} aria-label="Decrease quantity">
            <FiMinus aria-hidden="true" />
          </button>
          <span aria-live="polite" aria-label={`Quantity ${quantity}`}>{quantity}</span>
          <button type="button" onClick={() => step(1)} disabled={isSoldOut || quantity >= maxQty} aria-label="Increase quantity">
            <FiPlus aria-hidden="true" />
          </button>
        </div>
        <AddToCartButton
          product={{ ...product, selectedSize: size }}
          qty={quantity}
          icon={false}
          preview={preview}
          className="pbar__add"
        />
        <button type="button" onClick={handleBuyNow} disabled={isSoldOut} className="pbar__buy">
          Buy now
        </button>
      </div>
    </div>
  );
}
