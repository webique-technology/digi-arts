"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiEyeLine,
} from "react-icons/ri";
import { imageUrl } from "@/lib/api";
import { useMyOrders, useOrderTracking } from "@/lib/orders";
import ShipmentTimeline from "@/components/ShipmentTimeline";
import { formatDeliveryDate } from "@/lib/delivery";

function OrderTracking({ order }) {
  const { loading, data, error } = useOrderTracking(order.number, true);
  const tracking = data?.shipment?.tracking;
  const etd = data?.shipment?.etd || order.etd;
  const delivered = data?.status === "delivered" || tracking?.delivered;

  return (
    <div className="account-order-card__tracking">
      <p className="account-order-card__address-label">
        {order.courier || "Courier"} · AWB {order.awb}
      </p>
      {etd && !delivered && !(tracking?.found && tracking?.etd) && <p className="shiptrack__eta">Expected delivery: <strong>{formatDeliveryDate(etd)}</strong></p>}
      {loading && <p className="shiptrack__empty">Checking with the courier…</p>}
      {!loading && error && <p className="shiptrack__empty">{error}</p>}
      {!loading && tracking && <ShipmentTimeline tracking={tracking} />}
    </div>
  );
}

export default function OrdersPage() {
  const { orders, loading, error } = useMyOrders();
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [trackingOrderId, setTrackingOrderId] = useState(null);

  useEffect(() => {
    if (orders.length) setExpandedOrderId(orders[0].id);
  }, [orders]);

  const toggleOrder = (id) => {
    setExpandedOrderId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="account-orders">
      <h1 className="account-page-title">My Orders</h1>

      {loading && <p className="account-orders__empty">Loading your orders…</p>}
      {error && <p className="account-orders__empty">{error}</p>}
      {!loading && !error && !orders.length && (
        <p className="account-orders__empty">
          You haven&apos;t placed any orders yet. <Link href="/products">Start shopping</Link>
        </p>
      )}

      <div className="account-orders-list">
        {orders.map((order) => {
          const isExpanded = expandedOrderId === order.id;

          return (
            <div key={order.id} className="account-order-card">
              <div
                className="account-order-card__header"
                onClick={() => toggleOrder(order.id)}
              >
                <div className="account-order-card__title-meta">
                  <h4 className="account-order-card__id">{order.number}</h4>
                  <span className="account-order-card__date">
                    {order.date}
                  </span>
                </div>

                <div className="account-order-card__header-right">
                  <span
                    className={`account-badge account-badge--${order.statusType}`}
                  >
                    {order.status}
                  </span>
                  <div className="account-order-card__pricing">
                    <span className="account-order-card__amount">
                      ₹{order.total.toLocaleString("en-IN")}
                    </span>
                    <span className="account-order-card__items-count">
                      {order.itemCount} item{order.itemCount > 1 ? "s" : ""}
                    </span>
                  </div>
                  <span className="account-order-card__arrow">
                    {isExpanded ? <RiArrowUpSLine /> : <RiArrowDownSLine />}
                  </span>
                </div>
              </div>

              {/* Dynamic Items & Delivery Details */}
              {isExpanded && (
                <div className="account-order-card__expanded">
                  {order.items?.map((item) => (
                    <div key={item.id} className="account-order-card__item">
                      <div className="account-order-card__item-thumb">
                        {item.image && <img src={imageUrl(item.image)} alt="" />}
                      </div>
                      <div className="account-order-card__item-info">
                        <h5 className="account-order-card__item-name">
                          {item.name}
                        </h5>
                        <p className="account-order-card__item-qty">
                          Qty: {item.qty}
                        </p>
                      </div>
                      <span className="account-order-card__item-price">
                        ₹{item.price.toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}

                  <div className="account-order-card__address-box">
                    <p className="account-order-card__address-label">
                      Delivery Address
                    </p>
                    <p className="account-order-card__address-text">
                      {order.deliveryAddress}
                    </p>
                  </div>

                  {order.awb && trackingOrderId === order.id && (
                    <OrderTracking order={order} />
                  )}

                  <div className="account-order-card__actions">
                    <button
                      type="button"
                      className="account-btn account-btn--outline"
                      disabled={!order.awb}
                      title={order.awb ? undefined : "Tracking appears once your order ships"}
                      aria-expanded={order.awb ? trackingOrderId === order.id : undefined}
                      onClick={() =>
                        setTrackingOrderId((prev) => (prev === order.id ? null : order.id))
                      }
                    >
                      <RiEyeLine />{" "}
                      {trackingOrderId === order.id && order.awb ? "Hide Tracking" : "Track Order"}
                    </button>
                    <button
                      type="button"
                      className="account-btn account-btn--outline"
                    >
                      Buy Again
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}