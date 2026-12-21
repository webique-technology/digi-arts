"use client";

import { useState } from "react";
import Link from "next/link";
import { FaFacebookF, FaInstagram, FaWhatsapp, FaYoutube, FaLock } from "react-icons/fa";
import { HiOutlineMail, HiOutlinePhone } from "react-icons/hi";
import { FiArrowRight, FiRefreshCw, FiAward } from "react-icons/fi";
import { SiVisa, SiMastercard, SiPhonepe } from "react-icons/si";
import { apiUrl } from "@/lib/api";
import { SITE_INFO } from "@/data/site";
import StickyWhatsApp from "@/components/StickyWhatsApp";

const EMAIL = "digiartsstore@gmail.com";
const PHONE = { href: "tel:+919822831883", label: "+91 98228 31883" };

const SOCIALS = [
  { label: "Instagram", href: SITE_INFO.instagram || "https://www.instagram.com/digi_arts11", Icon: FaInstagram },
  { label: "WhatsApp", href: SITE_INFO.whatsapp, Icon: FaWhatsapp },
  { label: "Facebook", href: SITE_INFO.facebook, Icon: FaFacebookF },
  { label: "YouTube", href: SITE_INFO.youtube, Icon: FaYoutube },
].filter((s) => s.href);

const COLUMNS = [
  {
    title: "Shop",
    links: [
      { label: "All products", href: "/products" },
      { label: "Best sellers", href: "/products?bestseller=1" },
      { label: "Bulk orders", href: "/bulk-order" },
      { label: "My account", href: "/account" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About us", href: "/about" },
      { label: "Blogs", href: "/blog" },
      { label: "Contact us", href: "/contact" },
    ],
  },
  {
    title: "Policies",
    links: [
      { label: "Privacy policy", href: "/privacy-policy" },
      { label: "Terms of service", href: "/terms-of-service" },
      { label: "Refund policy", href: "/refund-policy" },
    ],
  },
];

const PROMISES = [
  { Icon: FaLock, title: "Secure payments", text: "UPI, cards & net banking via PhonePe" },
  { Icon: FiAward, title: "100% authentic", text: "Genuine Digi Art’s products" },
  { Icon: FiRefreshCw, title: "Easy returns", text: "See our refund policy", href: "/refund-policy" },
];

export default function Footer() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(apiUrl("/newsletter"), {
        credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) throw new Error(json.message || "Could not subscribe right now");
      setMsg({ ok: true, text: "Thanks for subscribing! Watch your inbox for festive offers." });
      setEmail("");
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <footer className="da-footer">
      <div className="container">
        <ul className="da-footer__promises">
          {PROMISES.map(({ Icon, title, text, href }) => (
            <li key={title}>
              <span className="da-footer__promise-icon" aria-hidden="true"><Icon /></span>
              <span>
                <strong>{title}</strong>
                {href ? <Link href={href}>{text}</Link> : <small>{text}</small>}
              </span>
            </li>
          ))}
        </ul>

        <div className="da-footer__main">
          <div className="da-footer__brand">
            <Link href="/" className="da-footer__brand-title" aria-label="Digi Art’s Store home">
              Digi Art’s
            </Link>
            <p className="da-footer__tagline">
              Premium festive products and home décor that celebrate Indian traditions with modern elegance.
            </p>
            <ul className="da-footer__contact">
              <li>
                <a href={`mailto:${EMAIL}`}>
                  <HiOutlineMail aria-hidden="true" />
                  {EMAIL}
                </a>
              </li>
              <li>
                <a href={PHONE.href}>
                  <HiOutlinePhone aria-hidden="true" />
                  {PHONE.label}
                </a>
              </li>
            </ul>
            {SOCIALS.length > 0 && (
              <ul className="da-footer__socials" aria-label="Follow us">
                {SOCIALS.map(({ label, href, Icon }) => (
                  <li key={label}>
                    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} (opens in a new tab)`}>
                      <Icon aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} className="da-footer__col" aria-labelledby={`footer-${col.title.toLowerCase()}`}>
              <h2 id={`footer-${col.title.toLowerCase()}`} className="da-footer__heading">{col.title}</h2>
              <ul>
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="da-footer__newsletter">
            <h2 className="da-footer__heading" id="footer-newsletter">Get festive offers first</h2>
            <p>New collections and subscriber-only deals. No spam.</p>
            <form onSubmit={handleSubscribe} className="da-footer__form" aria-labelledby="footer-newsletter">
              <label htmlFor="footer-email" className="visually-hidden">Email address</label>
              <input
                id="footer-email"
                type="email"
                placeholder="Your email address"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <button type="submit" disabled={busy} aria-label="Subscribe">
                {busy ? "…" : <FiArrowRight aria-hidden="true" />}
              </button>
            </form>
            <p className={`da-footer__msg ${msg ? (msg.ok ? "is-ok" : "is-err") : ""}`} role="status" aria-live="polite">
              {msg?.text}
            </p>
          </div>
        </div>
      </div>

      <div className="da-footer__bottom">
        <div className="container da-footer__bottom-inner">
          <span>&copy; {new Date().getFullYear()} Digi Art’s Store. All rights reserved.</span>
          <span className="da-footer__pay" aria-label="We accept UPI, PhonePe, Visa and Mastercard">
            <span className="da-footer__pay-badge da-footer__pay-badge--upi" aria-hidden="true">UPI</span>
            <span className="da-footer__pay-badge" aria-hidden="true"><SiPhonepe style={{ color: "#5f259f" }} /></span>
            <span className="da-footer__pay-badge" aria-hidden="true"><SiVisa style={{ color: "#1a1f71" }} /></span>
            <span className="da-footer__pay-badge" aria-hidden="true"><SiMastercard style={{ color: "#eb001b" }} /></span>
          </span>
          <span>
            Designed &amp; developed by{" "}
            <a href="https://webique.in" target="_blank" rel="noopener noreferrer">Webique Technology</a>
          </span>
        </div>
      </div>
      <StickyWhatsApp />
    </footer>
  );
}
