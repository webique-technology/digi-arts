"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { metaItems, trackMetaEvent } from "@/lib/metaPixel";
import { useRouter } from "next/navigation";
import { Container, Row, Col, Form } from "react-bootstrap";
import { useCart } from "./CartProvider";
import { apiFetch, apiUrl, imageUrl } from "@/lib/api";
import { formatDeliveryDate, savePincode, useDeliveryEstimate } from "@/lib/delivery";
import { rupee, shippingFor, onlyDigits, quantityLineTotal } from "@/lib/utils";
import useShipping from "@/lib/useShipping";
import { FaQuestionCircle, FaLock, FaCheckCircle } from "react-icons/fa";
import { FiMinus, FiPlus, FiTrash2 } from "react-icons/fi";
import { SiVisa, SiMastercard, SiPhonepe, SiGooglepay, SiPaytm } from "react-icons/si";
import { useAuth } from "./AuthProvider";
import Logo from "./Logo";
import { INDIAN_STATES as STATES } from "@/lib/states";
import { isBuyNowUrl, readBuyNow, saveBuyNow, markBuyNowOrder, endBuyNow } from "@/lib/buyNow";
import { idempotencyKeyFor, resetCheckoutAttempt, saveOrderToken, isPhonePePayPage } from "@/lib/payments";


const EMPTY_FORM = {
  email: "",
  country: "India",
  firstName: "",
  lastName: "",
  address: "",
  city: "",
  state: "Maharashtra",
  pincode: "",
  phone: "",
  saveInfo: true,
  paymentMethod: "phonepe", // 'phonepe' | 'cod'
  billingAddress: "same", // 'same' | 'different'
};

export default function CheckoutFlow() {
  const router = useRouter();
  const cart = useCart();
  const shipCfg = useShipping();
  // undefined until the URL is read; null = checking out the cart; [item] = "Buy now" for one product
  const [buyNow, setBuyNow] = useState(undefined);
  useEffect(() => {
    const item = isBuyNowUrl() ? readBuyNow() : null;
    setBuyNow(item ? [item] : null);
  }, []);
  const updateBuyNow = (next) => {
    saveBuyNow(next[0] || null);
    setBuyNow(next);
  };

  const items = buyNow || cart.items;
  const ready = cart.ready && buyNow !== undefined;
  const subtotal = buyNow
    ? Math.round(buyNow.reduce((n, i) => n + quantityLineTotal(i.price, i.qty), 0) * 100) / 100
    : cart.subtotal;
  const hasPreviewItems = items.some((i) => i.preview);
  const maxQtyOf = (i) => Math.max(1, Math.min(50, Number(i.stock) || 50));
  const setQty = (item, q) => {
    if (!buyNow) return cart.setQty(item, q);
    updateBuyNow(q <= 0 ? [] : buyNow.map((i) => (i.key === item.key ? { ...i, qty: Math.min(maxQtyOf(i), q) } : i)));
  };
  const remove = (item) => (buyNow ? updateBuyNow(buyNow.filter((i) => i.key !== item.key)) : cart.remove(item));
  const clear = () => (buyNow ? (endBuyNow(), setBuyNow([])) : cart.clear());

  const [f, setF] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  // Coupon state
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);

  const { user, ready: authReady, isLoggedIn, openLogin, setUser } = useAuth();
  const addresses = user?.addresses || [];
  const [addressId, setAddressId] = useState("");

  const fillFrom = (a) => {
    const [firstName, ...rest] = String(a.name || "").split(/\s+/);
    setF((cur) => ({
      ...cur,
      firstName: firstName || "",
      lastName: rest.join(" "),
      address: a.line1 || "",
      city: a.city || "",
      state: STATES.includes(a.state) ? a.state : EMPTY_FORM.state,
      pincode: a.pincode || "",
      phone: a.phone || "",
    }));
    setAddressId(a.id || a._id || "");
  };

  // Prefill from the signed-in customer's default address once the session is known
  const userId = user?.id || user?._id;
  useEffect(() => {
    if (!user) return;
    setF((cur) => ({ ...cur, email: cur.email || user.email || "", phone: cur.phone || user.phone || "" }));
    const a = user.addresses?.find((x) => x.is_default) || user.addresses?.[0];
    if (a) {
      fillFrom(a);
      setF((cur) => ({ ...cur, saveInfo: false }));
    }
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Coming back from PhonePe with the browser's back button restores this page mid-submit
  useEffect(() => {
    const onShow = (e) => e.persisted && setBusy(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const handleChange = (k) => (e) => {
    const val =
      e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setF((prev) => ({ ...prev, [k]: val }));
    if (["firstName", "lastName", "address", "city", "state", "pincode", "phone"].includes(k)) setAddressId("");
    if (errors[k]) {
      setErrors((err) => ({ ...err, [k]: undefined }));
    }
  };

  const applyCode = useCallback(async (c, sub, silent = false) => {
    setCouponBusy(true);
    if (!silent) setCouponMsg("");
    try {
      const res = await fetch(apiUrl("/coupons/validate"), {
        credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: c, subtotal: sub }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || j.success === false) {
        throw new Error(
          j.data?.coupon || j.message || "Could not apply this coupon",
        );
      }
      setCoupon(j.data);
      setCouponMsg("");
      setCode("");
    } catch (err) {
      setCoupon(null);
      if (!silent) setCouponMsg(err.message || "Invalid coupon code");
    } finally {
      setCouponBusy(false);
    }
  }, []);

  const couponCode = coupon?.code;
  useEffect(() => {
    if (couponCode) applyCode(couponCode, subtotal);
  }, [subtotal]); // eslint-disable-line react-hooks/exhaustive-deps

  const [offers, setOffers] = useState([]);
  useEffect(() => {
    fetch(apiUrl("/coupons"))
      .then((r) => r.json())
      .then((j) => setOffers(Array.isArray(j.data) ? j.data : []))
      .catch(() => {});
  }, []);

  const discount = coupon ? Math.min(coupon.discount, subtotal) : 0;
  const isAddressFilled =
    f.address.trim().length > 3 && f.city.trim() && /^\d{6}$/.test(f.pincode);
  const ship = isAddressFilled ? shippingFor(subtotal, shipCfg) : 0;
  const total = Math.max(
    0,
    Math.round((subtotal - discount + ship) * 100) / 100,
  );
// Meta Pixel - InitiateCheckout
const checkoutTracked = useRef(false);

useEffect(() => {
  if (
    !ready ||
    !authReady ||
    !isLoggedIn ||
    !items.length ||
    hasPreviewItems ||
    checkoutTracked.current
  ) {
    return;
  }

  checkoutTracked.current = true;

  trackMetaEvent("InitiateCheckout", {
    content_ids: items.map((item) => String(item.id)),
    content_type: "product",
    contents: items.map((item) => ({
      id: String(item.id),
      quantity: Number(item.qty) || 1,
    })),
    num_items: items.reduce(
      (sum, item) => sum + Number(item.qty || 0),
      0
    ),
    value: Math.max(0, subtotal - discount),
    currency: "INR",
  });
}, [
  ready,
  authReady,
  isLoggedIn,
  items,
  hasPreviewItems,
  subtotal,
  discount,
]);
  const validateForm = () => {
    const errs = {};
    if (!f.firstName.trim()) errs.firstName = "Enter your first name";
    if (!f.lastName.trim()) errs.lastName = "Enter your last name";
    if (!f.address.trim() || f.address.trim().length < 5)
      errs.address = "Enter complete address";
    if (!f.city.trim()) errs.city = "Enter city";
    if (!/^\d{6}$/.test(f.pincode))
      errs.pincode = "Enter a valid 6-digit PIN code";
    if (!/^[6-9]\d{9}$/.test(onlyDigits(f.phone).slice(-10))) {
      errs.phone = "Enter a valid 10-digit phone number";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (busy) return;
    setFormError("");

    if (!validateForm()) {
      window.scrollTo({ top: 100, behavior: "smooth" });
      return;
    }

    setBusy(true);
    let leaving = false;

    try {
      const payload = {
        customer_name: `${f.firstName} ${f.lastName}`.trim(),
        email: f.email,
        phone: onlyDigits(f.phone).slice(-10),
        address: f.address,
        city: f.city,
        state: f.state,
        pincode: f.pincode,
        payment_method: f.paymentMethod,
        coupon_code: coupon?.code || "",
        items: items.map((i) => ({ id: i.id, qty: i.qty })),
      };

      // A typed (not picked) address goes to the account's address book before payment starts
      if (f.saveInfo && !addressId) {
        try {
          const r = await apiFetch("/auth/addresses", {
            method: "POST",
            body: {
              name: payload.customer_name,
              phone: payload.phone,
              line1: f.address,
              city: f.city,
              state: f.state,
              pincode: f.pincode,
              is_default: !addresses.length,
            },
          });
          if (Array.isArray(r.data)) setUser((u) => (u ? { ...u, addresses: r.data } : u));
        } catch {}
      }

      const key = idempotencyKeyFor(payload);
      let res;
      let json = {};
      // 409 + retry: an earlier submit of this same checkout is still opening the PhonePe order
      for (let attempt = 0; attempt < 4; attempt++) {
        res = await fetch(apiUrl("/orders"), {
          credentials: "include",
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": key },
          body: JSON.stringify(payload),
        });
        json = await res.json().catch(() => ({}));
        if (!(res.status === 409 && json.data?.retry)) break;
        await new Promise((r) => setTimeout(r, 1500));
      }

      const data = json.data || {};
      if (data.order_number && data.access_token) saveOrderToken(data.order_number, data.access_token);

      if (!res.ok || json.success === false) {
        if (res.status === 401) {
          setUser(null);
          throw new Error("Your session has ended. Please sign in again to place your order.");
        }
        if (res.status === 422 && Array.isArray(data?.unavailable)) {
          const gone = items.filter((i) => data.unavailable.includes(String(i.id)));
          gone.forEach((i) => remove(i));
          if (gone.length) {
            throw new Error(
              `${gone.map((i) => i.title).join(", ")} ${gone.length > 1 ? "are" : "is"} no longer available and ${gone.length > 1 ? "were" : "was"} removed from your cart. Please review your order and press Pay now again.`,
            );
          }
        }
        if (res.status === 422 && data && typeof data === "object" && !data.order_number) setErrors((cur) => ({ ...cur, ...data }));
        throw new Error(data?.payment_method || json.message || "Could not place your order. Please try again.");
      }

      if (data.payment_method === "phonepe") {
        if (buyNow) markBuyNowOrder(data.order_number);
        if (data.payment_status === "pending" && isPhonePePayPage(data.redirect_url)) {
          leaving = true;
          // PhonePe collects the payment details on its own page, so this is the last step we can see
          trackMetaEvent(
            "AddPaymentInfo",
            { ...metaItems(items), value: Number(data.total) || 0, currency: "INR" },
            `pay-${data.order_number}`,
          );
          window.location.assign(data.redirect_url);
          return;
        }
        if (data.payment_status === "failed" || data.payment_status === "expired") {
          resetCheckoutAttempt();
          throw new Error("Your previous payment did not go through. Press Pay now to try again.");
        }
        router.push(`/payment/status?order=${encodeURIComponent(data.order_number)}`);
        return;
      }

      sessionStorage.setItem(
        "Digi Art’s Store_last_order",
        JSON.stringify({ ...data, name: payload.customer_name, phone: payload.phone }),
      );
      resetCheckoutAttempt();
      clear();
      router.push("/order-success");
    } catch (err) {
      setFormError(err.message || "Failed to process order. Please try again.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      if (!leaving) setBusy(false);
    }
  };

  if (!ready) {
    return (
      <div className="d-flex align-items-center justify-content-center py-5">
        <div className="spinner-border checkout-spinner" role="status" />
      </div>
    );
  }

  if (!items.length) {
    return (
      <Container className="py-5 text-center">
        <div className="p-5 border rounded-3 bg-white shadow-sm max-w-md mx-auto">
          <h2 className="fw-bold mb-3">{buyNow ? "Nothing to check out" : "Your cart is empty"}</h2>
          <p className="text-muted mb-4">
            Add products to your cart before proceeding to checkout.
          </p>
          <Link href="/products" className="btn btn-dark px-4 py-2">
            Continue Shopping
          </Link>
        </div>
      </Container>
    );
  }

  const header = (
    <header className="border-bottom shadow-sm sticky-top bg-white top-0 z-3">
      <nav className="w-100">
        <Container className="d-flex align-items-center justify-content-center">
          <Link href="/" className="d-flex align-items-center justify-content-center" style={{ width: "150px" }} aria-label="Back to store">
            <Logo className={"w-100"} />
          </Link>
        </Container>
      </nav>
    </header>
  );

  if (!authReady) {
    return (
      <div className="checkout-page">
        {header}
        <div className="d-flex align-items-center justify-content-center py-5">
          <div className="spinner-border checkout-spinner" role="status" />
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    const count = items.reduce((n, i) => n + Number(i.qty || 0), 0);
    return (
      <div className="checkout-page min-vh-100">
        {header}
        <Container className="py-5">
          <div className="checkout-gate">
            <span className="checkout-gate__icon"><FaLock aria-hidden="true" /></span>
            <h1>Sign in to check out</h1>
            <p>
              Sign in with your mobile number to place your order. We&rsquo;ll keep your addresses and orders in your account.
            </p>
            <div className="checkout-gate__cart">
              <span>{count} {count === 1 ? "item" : "items"} in your cart</span>
              <strong>{rupee(subtotal)}</strong>
            </div>
            <button type="button" className="checkout-btn" onClick={openLogin}>
              Sign in with mobile number
            </button>
            <Link href="/cart" className="checkout-gate__back">Back to cart</Link>
          </div>
        </Container>
      </div>
    );
  }

  return (
    <div className="checkout-page bg-white min-vh-100 pb-4 pb-lg-5 position-relative">
      {header}
      <Container fluid="lg" className="mt-4">
        <Row className="justify-content-center">
          <Col lg={10}>
            <Row className="g-4 justify-content-center">
              {/* ================= LEFT COLUMN: Form Flow ================= */}
              <Col md={7} xl={7} className="pe-lg-5 border-end-lg">
                <Form onSubmit={handleSubmitOrder} noValidate>
                  {formError && (
                    <div className="alert alert-danger py-2 mb-4" role="alert">
                      {formError}
                    </div>
                  )}

                  {/* 1. Contact Section */}
                  <div className="checkout-section mb-4">
                    <h2 className="h5 fw-bold mb-2">Contact</h2>
                    <div className="checkout-contact">
                      <span className="checkout-contact__phone">{user?.phone || user?.name}</span>
                      <span className="checkout-signedin">
                        <FaCheckCircle aria-hidden="true" />
                        Signed in
                      </span>
                    </div>
                  </div>

                  {/* 2. Delivery Address */}
                  <div className="checkout-section mb-4">
                    <h2 className="h5 fw-bold mb-3">Delivery</h2>

                    {addresses.length > 0 && (
                      <div className="mb-3">
                        <Form.Label htmlFor="saved-address" className="small text-muted mb-1">
                          Saved addresses
                        </Form.Label>
                        <Form.Select
                          id="saved-address"
                          value={addressId}
                          onChange={(e) => {
                            const a = addresses.find((x) => (x.id || x._id) === e.target.value);
                            if (a) return fillFrom(a);
                            setAddressId("");
                            setF((cur) => ({ ...cur, firstName: "", lastName: "", address: "", city: "", pincode: "", saveInfo: true }));
                          }}
                          className="checkout-input"
                        >
                          <option value="">Use a new address</option>
                          {addresses.map((a) => (
                            <option key={a.id || a._id} value={a.id || a._id}>
                              {a.name} · {a.line1}, {a.city} {a.pincode}
                            </option>
                          ))}
                        </Form.Select>
                      </div>
                    )}

                    <div className="mb-3">
                      <Form.Label className="small text-muted mb-1">
                        Country/Region
                      </Form.Label>
                      <Form.Select
                        value={f.country}
                        onChange={handleChange("country")}
                        className="checkout-input"
                      >
                        <option value="India">India</option>
                      </Form.Select>
                    </div>

                    <Row className="g-2 mb-2">
                      <Col sm={6}>
                        <Form.Control
                          type="text"
                          placeholder="First name"
                          value={f.firstName}
                          onChange={handleChange("firstName")}
                          isInvalid={!!errors.firstName}
                          className="checkout-input"
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.firstName}
                        </Form.Control.Feedback>
                      </Col>
                      <Col sm={6}>
                        <Form.Control
                          type="text"
                          placeholder="Last name"
                          value={f.lastName}
                          onChange={handleChange("lastName")}
                          isInvalid={!!errors.lastName}
                          className="checkout-input"
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.lastName}
                        </Form.Control.Feedback>
                      </Col>
                    </Row>

                    <div className="mb-2">
                      <Form.Control
                        type="text"
                        placeholder="Address"
                        value={f.address}
                        onChange={handleChange("address")}
                        isInvalid={!!errors.address}
                        className="checkout-input"
                      />
                      <Form.Control.Feedback type="invalid">
                        {errors.address}
                      </Form.Control.Feedback>
                    </div>

                    <Row className="g-2 mb-2">
                      <Col sm={4}>
                        <Form.Control
                          type="text"
                          placeholder="City"
                          value={f.city}
                          onChange={handleChange("city")}
                          isInvalid={!!errors.city}
                          className="checkout-input"
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.city}
                        </Form.Control.Feedback>
                      </Col>
                      <Col sm={4}>
                        <Form.Select
                          value={f.state}
                          onChange={handleChange("state")}
                          className="checkout-input"
                        >
                          {STATES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </Form.Select>
                      </Col>
                      <Col sm={4}>
                        <Form.Control
                          type="text"
                          placeholder="PIN code"
                          maxLength={6}
                          value={f.pincode}
                          onChange={handleChange("pincode")}
                          isInvalid={!!errors.pincode}
                          className="checkout-input"
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.pincode}
                        </Form.Control.Feedback>
                        <PincodeEstimate pincode={f.pincode} cod={f.paymentMethod === "cod"} />
                      </Col>
                    </Row>

                    <div className="position-relative mb-2">
                      <Form.Control
                        type="tel"
                        placeholder="Phone"
                        maxLength={10}
                        value={f.phone}
                        onChange={handleChange("phone")}
                        isInvalid={!!errors.phone}
                        className="checkout-input"
                      />
                      <FaQuestionCircle
                        className="position-absolute end-0 top-50 translate-middle-y me-3 text-muted"
                        style={{ cursor: "pointer" }}
                      />
                      <Form.Control.Feedback type="invalid">
                        {errors.phone}
                      </Form.Control.Feedback>
                    </div>

                    {!addressId && (
                      <Form.Check
                        type="checkbox"
                        id="save-info"
                        label="Save this address to my account for next time"
                        checked={f.saveInfo}
                        onChange={handleChange("saveInfo")}
                        className="mt-2 small text-muted custom-checkout-checkbox"
                      />
                    )}
                  </div>

                  {/* 3. Shipping method box */}
                  <div className="checkout-section mb-4">
                    <h2 className="h6 fw-bold mb-2">Shipping method</h2>
                    <div className="p-3 bg-light rounded text-center text-muted small border">
                      {isAddressFilled
                        ? `Standard Delivery (3-5 Business Days) — ${ship === 0 ? "Free" : rupee(ship)}`
                        : "Enter your shipping address to view available shipping methods."}
                    </div>
                  </div>

                  {/* 4. Payment Gateway Options */}
                  <div className="checkout-section mb-4">
                    <h2 className="h5 fw-bold mb-1">Payment</h2>
                    <p className="text-muted small mb-3">
                      All transactions are secure and encrypted.
                    </p>

                    <div className="paycard is-selected" role="radiogroup" aria-label="Payment method">
                      <label className="paycard__head" htmlFor="pay-phonepe">
                        <input
                          type="radio"
                          id="pay-phonepe"
                          name="paymentMethod"
                          checked={f.paymentMethod === "phonepe"}
                          onChange={() => setF((prev) => ({ ...prev, paymentMethod: "phonepe" }))}
                        />
                        <span className="paycard__radio" aria-hidden="true" />
                        <span className="paycard__title">
                          <strong>Pay online</strong>
                          <small>UPI, cards, net banking &amp; EMI</small>
                        </span>
                        <span className="paycard__brands" aria-hidden="true">
                          <span className="paycard__brand paycard__brand--upi">UPI</span>
                          <span className="paycard__brand"><SiVisa className="paycard__visa" /></span>
                          <span className="paycard__brand"><SiMastercard className="paycard__mc" /></span>
                          <span className="paycard__brand paycard__brand--more">+3</span>
                        </span>
                      </label>
                      <div className="paycard__body">
                        <div className="paycard__apps" aria-hidden="true">
                          <span><SiPhonepe className="paycard__phonepe" />PhonePe</span>
                          <span><SiGooglepay className="paycard__gpay" />Google Pay</span>
                          <span><SiPaytm className="paycard__paytm" />Paytm</span>
                          <span className="paycard__any">Any UPI app</span>
                        </div>
                        <p className="paycard__note">
                          <FaLock aria-hidden="true" />
                          <span>You&rsquo;ll be taken to PhonePe&rsquo;s secure page to finish paying, then brought back here.</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 5. Billing Address */}
                  <div className="checkout-section mb-4">
                    <h2 className="h6 fw-bold mb-2">Billing address</h2>
                    <div className="border rounded-3 overflow-hidden">
                      <div
                        className={`p-3 border-bottom d-flex align-items-center cursor-pointer ${
                          f.billingAddress === "same"
                            ? "bg-light-green border-success border-2"
                            : "bg-white"
                        }`}
                        onClick={() =>
                          setF((prev) => ({ ...prev, billingAddress: "same" }))
                        }
                      >
                        <Form.Check
                          type="radio"
                          id="bill-same"
                          name="billingAddress"
                          label={
                            <span className="fw-semibold small ms-1">
                              Same as shipping address
                            </span>
                          }
                          checked={f.billingAddress === "same"}
                          onChange={() => {}}
                          className="m-0"
                        />
                      </div>
                      <div
                        className={`p-3 d-flex align-items-center cursor-pointer ${
                          f.billingAddress === "different"
                            ? "bg-light-green border-success border-2"
                            : "bg-white"
                        }`}
                        onClick={() =>
                          setF((prev) => ({
                            ...prev,
                            billingAddress: "different",
                          }))
                        }
                      >
                        <Form.Check
                          type="radio"
                          id="bill-different"
                          name="billingAddress"
                          label={
                            <span className="fw-semibold small ms-1">
                              Use a different billing address
                            </span>
                          }
                          checked={f.billingAddress === "different"}
                          onChange={() => {}}
                          className="m-0"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Submit CTA */}
                  <button
                    type="submit"
                    disabled={busy}
                    className="checkout-btn"
                  >
                    {busy ? (f.paymentMethod === "phonepe" ? "Redirecting to PhonePe…" : "Processing Order…") : <><FaLock aria-hidden="true" /> Pay {rupee(total)}</>}
                  </button>
                </Form>
              </Col>

              {/* ================= RIGHT COLUMN: Order Summary & Trust ================= */}
              <Col md={5} xl={5} className="ps-lg-4">
                <div
                  className="checkout-summary-sticky sticky-top z-2"
                  style={{ top: "30px" }}
                >
                  {/* Items List */}
                  <div className="checkout-items mb-3">
                    {buyNow && (
                      <p className="checkout-items__note">
                        Buying this item only. Your cart is unchanged.
                      </p>
                    )}
                    {items.map((item) => (
                      <div
                        key={item.key || item.id}
                        className="checkout-item d-flex align-items-center justify-content-between py-2 border-bottom"
                      >
                        <div className="d-flex align-items-center gap-3">
                          <div className="position-relative product-img-wrapper border rounded-2 p-1 bg-white">
                            <img
                              src={imageUrl(
                                item.primary_image ||
                                  item.image ||
                                  "/demo-products/placeholder.webp",
                              )}
                              alt={item.title}
                              className="rounded object-fit-cover"
                              style={{ width: "64px", height: "64px" }}
                            />
                          </div>
                          <div>
                            <h6 className="mb-0 fw-semibold text-dark small">
                              {item.title}
                            </h6>
                            <small className="text-muted d-block" style={{ fontSize: "0.75rem" }}>
                              {rupee(item.price)} each
                            </small>
                            <div className="checkout-item__controls">
                              <div className="checkout-qty" role="group" aria-label={`Quantity for ${item.title}`}>
                                <button
                                  type="button"
                                  onClick={() => setQty(item, item.qty - 1)}
                                  disabled={busy || item.qty <= 1}
                                  aria-label="Decrease quantity"
                                >
                                  <FiMinus aria-hidden="true" />
                                </button>
                                <span aria-live="polite">{item.qty}</span>
                                <button
                                  type="button"
                                  onClick={() => setQty(item, item.qty + 1)}
                                  disabled={busy || item.qty >= maxQtyOf(item)}
                                  aria-label="Increase quantity"
                                >
                                  <FiPlus aria-hidden="true" />
                                </button>
                              </div>
                              <button
                                type="button"
                                className="checkout-item__remove"
                                onClick={() => remove(item)}
                                disabled={busy}
                                aria-label={`Remove ${item.title}`}
                              >
                                <FiTrash2 aria-hidden="true" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        </div>
                        <strong className="text-dark small align-self-start pt-1">
                          {rupee(quantityLineTotal(item.price, item.qty))}
                        </strong>
                      </div>
                    ))}
                  </div>

                  <div className="coupons mb-3">
                    {coupon ? (
                      <div className="coupons__applied">
                        <FaCheckCircle aria-hidden="true" />
                        <span>
                          <strong>{coupon.code}</strong> applied · you save {rupee(discount)}
                        </span>
                        <button type="button" onClick={() => setCoupon(null)}>Remove</button>
                      </div>
                    ) : (
                      <Form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (code.trim()) applyCode(code.trim(), subtotal);
                        }}
                        className="coupons__form"
                      >
                        <Form.Control
                          type="text"
                          placeholder="Coupon code"
                          aria-label="Coupon code"
                          value={code}
                          onChange={(e) => setCode(e.target.value.toUpperCase())}
                          className="checkout-input"
                        />
                        <button type="submit" disabled={couponBusy || !code.trim()}>
                          {couponBusy ? "…" : "Apply"}
                        </button>
                      </Form>
                    )}

                    {couponMsg && <div className="coupons__error">{couponMsg}</div>}

                    {!coupon &&
                      offers.map((o) => {
                        const short = Math.max(0, o.min_order - subtotal);
                        const off = o.type === "percent" ? `${o.value}% off` : `${rupee(o.value)} off`;
                        return (
                          <div key={o.code} className={`coupons__offer${short ? " is-locked" : ""}`}>
                            <div className="coupons__info">
                              <span className="coupons__code">{o.code}</span>
                              <span className="coupons__desc">
                                {off}
                                {o.min_order ? ` on orders above ${rupee(o.min_order)}` : ""}
                                {o.max_discount ? `, up to ${rupee(o.max_discount)}` : ""}
                              </span>
                              {short > 0 && <span className="coupons__hint">Add {rupee(short)} more to use this</span>}
                            </div>
                            <button
                              type="button"
                              disabled={couponBusy || short > 0}
                              onClick={() => applyCode(o.code, subtotal)}
                            >
                              Apply
                            </button>
                          </div>
                        );
                      })}
                  </div>

                  {/* Totals Table */}
                  <div className="py-2 border-bottom mb-3">
                    <div className="d-flex justify-content-between small text-muted mb-2">
                      <span>Subtotal</span>
                      <span className="text-dark fw-semibold">
                        {rupee(subtotal)}
                      </span>
                    </div>

                    {discount > 0 && (
                      <div className="d-flex justify-content-between small text-success mb-2">
                        <span>Discount ({coupon?.code})</span>
                        <span>−{rupee(discount)}</span>
                      </div>
                    )}

                    <div className="d-flex justify-content-between small text-muted mb-2">
                      <span>Shipping</span>
                      <span>
                        {isAddressFilled
                          ? ship === 0
                            ? "Free"
                            : rupee(ship)
                          : "Enter shipping address"}
                      </span>
                    </div>
                  </div>

                  {/* Grand Total */}
                  <div className="d-flex justify-content-between align-items-center mb-4">
                    <span className="fs-5 fw-bold text-dark">Total</span>
                    <div>
                      <span className="small text-muted me-1">INR</span>
                      <span className="fs-4 fw-bold text-dark">
                        {rupee(total)}
                      </span>
                    </div>
                  </div>
                </div>
              </Col>
            </Row>
          </Col>
        </Row>
      </Container>
    </div>
  );
}

// Delivery date for the entered PIN code (cached for the session in lib/delivery)
function PincodeEstimate({ pincode, cod }) {
  const { loading, data } = useDeliveryEstimate(pincode);
  useEffect(() => {
    if (data?.serviceable) savePincode(data.pincode);
  }, [data]);
  if (loading) return <small className="checkout-estimate">Checking delivery…</small>;
  if (!data) return null;
  if (!data.serviceable) return <small className="checkout-estimate is-error">We don&apos;t deliver to this PIN code yet.</small>;
  return (
    <small className={`checkout-estimate${cod && !data.cod_available ? " is-error" : ""}`}>
      {data.delivery_by ? <>Delivery by {formatDeliveryDate(data.delivery_by)}</> : "Delivers here"}
      {cod && !data.cod_available && " · Cash on delivery isn't available here"}
    </small>
  );
}
