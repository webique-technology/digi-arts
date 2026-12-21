"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Container, Row, Col } from "react-bootstrap";
import { useAuth } from "./AuthProvider";
import { useCart } from "./CartProvider";
import { BagIcon } from "./Icons";
import { SITE_INFO } from "@/data/site";
import {
  RiHome5Line,
  RiHome5Fill,
  RiUser3Line,
  RiUser3Fill,
  RiWhatsappLine,
} from "react-icons/ri";

export default function BottomNav() {
  const { isLoggedIn, openLogin } = useAuth();
  const { count = 0, setOpen, open } = useCart();
  const pathname = usePathname();

const phoneNumber = "919822831883";
  const message = "Hello, I would like to know more about your products.";

  const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
  // Product pages show their own buy bar here instead
  if (/^\/products\/[^/]+/.test(pathname || "")) return null;

  const isHomeActive = pathname === "/";
  const isAccountActive = pathname.startsWith("/account");
  const isCartActive = Boolean(open) || pathname === "/cart";
  const accountIcon = (
    <>
      <div className="bottom-nav__icon-wrapper">
        {isAccountActive ? <RiUser3Fill className="bottom-nav__icon" /> : <RiUser3Line className="bottom-nav__icon" />}
      </div>
      <span className="bottom-nav__label">Account</span>
    </>
  );

  return (
    <nav
      className="bottom-nav d-block d-md-none"
      aria-label="Mobile Navigation"
    >
      <Container fluid className="px-0">
        <Row className="g-0 align-items-center text-center">
          {/* 1. Home Tab */}
          <Col xs={3}>
            <Link
              href="/"
              className={`bottom-nav__item ${
                isHomeActive ? "bottom-nav__item--active" : ""
              }`}
            >
              <div className="bottom-nav__icon-wrapper">
                {isHomeActive ? (
                  <RiHome5Fill className="bottom-nav__icon" />
                ) : (
                  <RiHome5Line className="bottom-nav__icon" />
                )}
              </div>
              <span className="bottom-nav__label">Home</span>
            </Link>
          </Col>

          {/* 2. Account Tab */}
          <Col xs={3}>
            {isLoggedIn ? (
              <Link href="/account" className={`bottom-nav__item ${isAccountActive ? "bottom-nav__item--active" : ""}`}>
                {accountIcon}
              </Link>
            ) : (
              <button type="button" onClick={openLogin} className="bottom-nav__item bottom-nav__btn">
                {accountIcon}
              </button>
            )}
          </Col>

          {/* 3. Cart Button (Live Count & Drawer Trigger) */}
          <Col xs={3}>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className={`bottom-nav__item bottom-nav__btn ${
                isCartActive ? "bottom-nav__item--active" : ""
              } ${count > 0 ? "has-items" : ""}`}
              aria-label={`Open cart${count > 0 ? `, ${count} items` : ""}`}
            >
              <div className="bottom-nav__icon-wrapper">
                {/* Same BagIcon as Header */}
                <BagIcon className="bottom-nav__icon" />

                {/* Live count badge that appears when items are added */}
                {count > 0 && (
                  <span className="bottom-nav__badge">{count}</span>
                )}
              </div>
              <span className="bottom-nav__label">Cart</span>
            </button>
          </Col>

          {/* 4. Whatsapp Button */}
          <Col xs={3}>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat with us on WhatsApp"
              className="bottom-nav__item"
            >
              <div className="bottom-nav__icon-wrapper">
                <RiWhatsappLine className="bottom-nav__icon" />
              </div>
              <span className="bottom-nav__label">Whatsapp</span>
            </a>
          </Col>
        </Row>
      </Container>
    </nav>
  );
}
