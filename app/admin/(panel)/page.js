"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  FiAlertTriangle, FiArrowRight, FiBriefcase, FiFolder, FiImage, FiMail, FiPackage, FiPlus, FiShoppingBag, FiUsers,
} from "react-icons/fi";
import { adminFetch } from "@/lib/api";
import { smallImage } from "@/lib/images";
import { formatPrice } from "@/lib/utils";
import { useAdmin } from "@/components/admin/AdminProvider";
import { TEST_IDS } from "@/components/testIds";
import demoCatalog from "@/data/demoCatalog.json";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};
const fmtDate = (d) =>
  new Date(String(d).replace(" ", "T")).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

export default function Dashboard() {
  const { admin } = useAdmin();

  const rawProducts = Array.isArray(demoCatalog) ? demoCatalog : demoCatalog.products || [];
  const defaultStats = {
    orders_new: 2,
    orders_total: 18,
    messages_unread: 1,
    products: rawProducts.length || 26,
    low_stock: rawProducts.filter((p) => Number(p.stock) <= 3).length,
    banners: 4,
  };

  const [s, setS] = useState(defaultStats);
  const [bulkNew, setBulkNew] = useState(null);
  const [orders, setOrders] = useState(null);
  const [low, setLow] = useState(null);
  const [enquiries, setEnquiries] = useState(null);
  const [today, setToday] = useState({ hello: "Welcome", date: "" });

  useEffect(() => {
    setToday({
      hello: greeting(),
      date: new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }),
    });
    adminFetch("/admin/stats")
      .then((r) => r?.data && setS(r.data))
      .catch((err) => console.warn("Using offline catalog stats:", err?.message));
    adminFetch("/admin/bulk-enquiries?limit=4")
      .then((r) => {
        setBulkNew(r?.meta?.counts?.new ?? 0);
        setEnquiries(r?.data || []);
      })
      .catch(() => setEnquiries([]));
    adminFetch("/admin/orders?limit=6")
      .then((r) => setOrders(r?.data || []))
      .catch(() => setOrders([]));
    adminFetch("/admin/products?stock=low&limit=5")
      .then((r) => setLow(r?.data || []))
      .catch(() => setLow([]));
  }, []);

  const kpis = [
    { title: "New orders", n: s?.orders_new, href: "/admin/orders", icon: FiShoppingBag, tone: "blue", note: "Waiting to be confirmed", alert: s?.orders_new },
    { title: "Total orders", n: s?.orders_total, href: "/admin/orders", icon: FiPackage, note: "All time" },
    { title: "New bulk enquiries", n: bulkNew ?? "–", href: "/admin/bulk-enquiries", icon: FiBriefcase, tone: "amber", note: "Not contacted yet", alert: bulkNew },
    { title: "Unread messages", n: s?.messages_unread, href: "/admin/messages", icon: FiMail, tone: "red", note: "From the contact form", alert: s?.messages_unread },
  ];
  const strip = [
    { label: "Products", n: s?.products, href: "/admin/products" },
    { label: "Low stock (≤3)", n: s?.low_stock, href: "/admin/products?stock=low", warn: s?.low_stock > 0 },
    { label: "Banners", n: s?.banners, href: "/admin/banners" },
    ...(s?.subscribers !== undefined ? [{ label: "Subscribers", n: s.subscribers, href: "/admin/subscribers" }] : []),
  ];

  return (
    <div className="dash">
      <div className="dash__head">
        <div>
          <h1>{today.hello}, {admin?.name || "Admin"}</h1>
          <p>{today.date ? `${today.date} · ` : ""}Here’s what’s happening in your store.</p>
        </div>
        <div className="dash__actions">
          <Link className="btn btn--outline" href="/admin/categories">
            <FiFolder aria-hidden="true" />Manage categories
          </Link>
          <Link className="btn btn--outline" href="/admin/banners/new" data-testid={TEST_IDS?.adminAddBanner}>
            <FiImage aria-hidden="true" />Add banner
          </Link>
          <Link className="btn" href="/admin/products/new" data-testid={TEST_IDS?.adminAddProduct}>
            <FiPlus aria-hidden="true" />Add product
          </Link>
        </div>
      </div>

      <div className="statgrid">
        {kpis.map(({ title, n, href, icon: Icon, tone, note, alert }) => (
          <Link key={title} href={href} className={`statcard${tone ? ` statcard--${tone}` : ""}${alert ? " statcard--alert" : ""}`}>
            <span className="statcard__k"><span className="statcard__ic"><Icon aria-hidden="true" /></span>{title}</span>
            <strong>{n ?? "–"}</strong>
            <small>{note}</small>
          </Link>
        ))}
      </div>

      <div className="dash__strip">
        {strip.map((x) => (
          <Link key={x.label} href={x.href} className={x.warn ? "is-warn" : ""}>
            <span>{x.label}</span>
            <strong>{x.n ?? "–"}</strong>
          </Link>
        ))}
      </div>

      <div className="dash__grid">
        <section className="panel dash__orders">
          <div className="panel__head">
            <h2>Recent orders</h2>
            <Link href="/admin/orders" className="dash__more">View all<FiArrowRight aria-hidden="true" /></Link>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                {orders === null ? <tr><td colSpan={5}>Loading…</td></tr>
                  : !orders.length ? <tr><td colSpan={5}>No orders yet.</td></tr>
                  : orders.map((o) => (
                    <tr key={o.id}>
                      <td><Link className="table__link" href={`/admin/orders?open=${o.id}`} data-row-open>{o.order_number}</Link><br /><small>{fmtDate(o.created_at)}</small></td>
                      <td>{o.customer_name}<br /><small>+91 {o.phone}</small></td>
                      <td>{o.items_count}</td>
                      <td><strong>{formatPrice(o.total)}</strong></td>
                      <td><span className={`spill spill--${o.status}`}>{o.status}</span></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="dash__side">
          <section className="panel">
            <div className="panel__head">
              <h2><FiAlertTriangle className="dash__warn-ic" aria-hidden="true" />Low stock</h2>
              <Link href="/admin/products?stock=low" className="dash__more">View all<FiArrowRight aria-hidden="true" /></Link>
            </div>
            {low === null ? <p className="dash__empty">Loading…</p>
              : !low.length ? <p className="dash__empty">Every product has more than 3 in stock.</p>
              : (
                <ul className="dash__list">
                  {low.map((p) => (
                    <li key={p.id}>
                      {p.primary_image ? <img src={smallImage(p.primary_image, p.primary_image_variants)} alt="" /> : <span className="dash__ph" />}
                      <Link href={`/admin/products/${p.id}`}>{p.title}</Link>
                      <span className={`spill ${Number(p.stock) ? "spill--low" : "spill--off"}`}>{Number(p.stock) ? `${p.stock} left` : "Sold out"}</span>
                    </li>
                  ))}
                </ul>
              )}
          </section>

          <section className="panel">
            <div className="panel__head">
              <h2>Latest bulk enquiries</h2>
              <Link href="/admin/bulk-enquiries" className="dash__more">View all<FiArrowRight aria-hidden="true" /></Link>
            </div>
            {enquiries === null ? <p className="dash__empty">Loading…</p>
              : !enquiries.length ? <p className="dash__empty">No bulk enquiries yet.</p>
              : (
                <ul className="dash__list dash__list--enq">
                  {enquiries.map((e) => (
                    <li key={e.id}>
                      <span className="dash__avatar"><FiUsers aria-hidden="true" /></span>
                      <div>
                        <Link href="/admin/bulk-enquiries">{e.business_name || e.name}</Link>
                        <small>{e.quantity} pcs{e.product_title ? ` · ${e.product_title}` : ""} · {e.city}</small>
                      </div>
                      <span className={`spill spill--enq-${e.status}`}>{e.status}</span>
                    </li>
                  ))}
                </ul>
              )}
          </section>
        </div>
      </div>
    </div>
  );
}
