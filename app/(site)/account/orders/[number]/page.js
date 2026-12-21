"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FiArrowLeft, FiCreditCard, FiFileText, FiMessageCircle } from "react-icons/fi";
import { imageUrl } from "@/lib/api";
import { useMyOrder } from "@/lib/orders";
import CopyText from "@/components/admin/CopyText";
import OrderTrackingCard from "@/components/OrderTrackingCard";
import OrderInvoice from "@/components/OrderInvoice";
import BuyAgainButton from "@/components/BuyAgainButton";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function OrderDetailsPage() {
  const { number } = useParams();
  const { order, loading, error } = useMyOrder(decodeURIComponent(number));

  const back = (
    <Link href="/account/orders" className="odetail__back">
      <FiArrowLeft aria-hidden="true" /> Back to my orders
    </Link>
  );

  if (loading || !order) {
    return (
      <div className="odetail">
        {back}
        <p className="account-orders__empty">{loading ? "Loading your order…" : error}</p>
      </div>
    );
  }

  const placed = new Date(order.createdAt);
  const cod = order.paymentMethod === "cod";
  const due = cod && order.paymentStatus !== "paid" && order.rawStatus !== "cancelled";

  return (
    <div className="odetail">
      {back}

      <header className="odetail__head">
        <div className="odetail__head-main">
        <h1 className="account-page-title odetail__title">
          Order <CopyText value={order.number} label="order number" code={false} />
        </h1>
        <p className="odetail__meta">
          Placed on {placed.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} at{" "}
          {placed.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} · {order.itemCount} item
          {order.itemCount === 1 ? "" : "s"} · {cod ? "Cash on delivery" : "Paid online"}
        </p>
        </div>
        <div className="odetail__actions">
          {order.rawStatus !== "cancelled" && (
            <button type="button" className="account-btn account-btn--outline" onClick={() => window.print()}>
              <FiFileText aria-hidden="true" /> Invoice
            </button>
          )}
          <BuyAgainButton items={order.items} />
        </div>
      </header>

      <OrderInvoice order={order} />

      <div className="odetail__grid">
        <div className="odetail__main">
          <section className="odetail__card" aria-labelledby="od-items">
            <h2 id="od-items" className="odetail__label">Items ({order.items.length})</h2>
            <ul className="odetail__items">
              {order.items.map((item) => (
                <li key={item.id} className="odetail__item">
                  <span className="odetail__thumb">{item.image && <img src={imageUrl(item.image)} alt="" />}</span>
                  <span className="odetail__item-info">
                    <span className="odetail__item-name">{item.name}</span>
                    <span className="odetail__item-qty">
                      Qty {item.qty}
                      {item.unitPrice ? ` × ₹${item.unitPrice.toLocaleString("en-IN")}` : ""}
                    </span>
                  </span>
                  <b className="odetail__item-price">₹{item.price.toLocaleString("en-IN")}</b>
                </li>
              ))}
            </ul>
          </section>

          <div className="odetail__card">
            <OrderTrackingCard order={order} />
          </div>
        </div>

        <aside className="odetail__side">
          <section className="odetail__card" aria-labelledby="od-sum">
            <h2 id="od-sum" className="odetail__label">Order summary</h2>
            <dl className="odetail__totals">
              <div><dt>Subtotal</dt><dd>{inr(order.subtotal)}</dd></div>
              {order.discount > 0 && (
                <div><dt>Discount{order.coupon ? ` (${order.coupon})` : ""}</dt><dd>−{inr(order.discount)}</dd></div>
              )}
              <div><dt>Shipping</dt><dd>{order.shipping ? inr(order.shipping) : "Free"}</dd></div>
              <div className="odetail__total"><dt>Total</dt><dd>{inr(order.total)}</dd></div>
            </dl>
            {due && (
              <p className="odetail__cod">
                <FiCreditCard aria-hidden="true" />
                <span>Pay <b>₹{order.total.toLocaleString("en-IN")}</b> in cash or UPI when it arrives</span>
              </p>
            )}
          </section>

          <section className="odetail__card" aria-labelledby="od-addr">
            <h2 id="od-addr" className="odetail__label">Shipping address</h2>
            <p className="odetail__name">{order.name}</p>
            <p className="odetail__muted">{order.deliveryAddress}</p>
            {order.phone && <p className="odetail__muted odetail__phone">{order.phone}</p>}
          </section>

          <section className="odetail__card" aria-labelledby="od-help">
            <h2 id="od-help" className="odetail__label">Need help?</h2>
            <p className="odetail__muted">Questions about this order? We usually reply within a few hours.</p>
            <a
              href={`https://wa.me/919822831883?text=${encodeURIComponent(`Hi, I need help with my order ${order.number}`)}`}
              className="account-btn odetail__help odetail__help--wa"
              target="_blank"
              rel="noopener noreferrer"
            >
              <FiMessageCircle aria-hidden="true" /> Chat on WhatsApp
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
            <Link href="/contact" className="odetail__contact">Other ways to reach us</Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
