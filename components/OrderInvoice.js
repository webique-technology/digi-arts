"use client";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Hidden on screen; the print stylesheet shows only this when the customer prints or saves as PDF
export default function OrderInvoice({ order }) {
  const placed = new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const paid = order.paymentMethod !== "cod" || order.paymentStatus === "paid";

  return (
    <div className="oinvoice" aria-hidden="true">
      <div className="oinvoice__head">
        <div>
          <p className="oinvoice__brand">Digi Art&apos;s Store</p>
          <p>digiarts.co.in</p>
        </div>
        <div className="oinvoice__right">
          <p className="oinvoice__title">Invoice</p>
          <p>Order {order.number}</p>
          <p>Date {placed}</p>
        </div>
      </div>

      <div className="oinvoice__bill">
        <p className="oinvoice__label">Bill to</p>
        <p><b>{order.name}</b></p>
        <p>{order.deliveryAddress}</p>
        {order.phone && <p>{order.phone}</p>}
      </div>

      <table className="oinvoice__table">
        <thead>
          <tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr>
        </thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.id}>
              <td>{i.name}</td>
              <td>{i.qty}</td>
              <td>{inr(i.unitPrice ?? i.price / (i.qty || 1))}</td>
              <td>{inr(i.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="oinvoice__totals">
        <div><dt>Subtotal</dt><dd>{inr(order.subtotal)}</dd></div>
        {order.discount > 0 && <div><dt>Discount{order.coupon ? ` (${order.coupon})` : ""}</dt><dd>−{inr(order.discount)}</dd></div>}
        <div><dt>Shipping</dt><dd>{order.shipping ? inr(order.shipping) : "Free"}</dd></div>
        <div className="oinvoice__grand"><dt>Total</dt><dd>{inr(order.total)}</dd></div>
      </dl>

      <p className="oinvoice__pay">
        Payment: {order.paymentMethod === "cod" ? "Cash on delivery" : "Paid online"} · {paid ? "Paid" : "Due on delivery"}
      </p>
      <p className="oinvoice__foot">Thank you for shopping with Digi Art&apos;s Store.</p>
    </div>
  );
}
