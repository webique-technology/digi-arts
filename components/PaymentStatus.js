
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "./CartProvider";
import { apiUrl } from "@/lib/api";
import {
  orderToken,
  forgetOrderToken,
  resetCheckoutAttempt,
  isPhonePePayPage,
} from "@/lib/payments";
import {
  isBuyNowOrder,
  endBuyNow,
  BUY_NOW_PATH,
} from "@/lib/buyNow";
import { metaItems, trackMetaEvent } from "@/lib/metaPixel";

const POLL_MS = 3000;
const POLL_FOR_MS = 2 * 60 * 1000;

export default function PaymentStatus() {
  const router = useRouter();
  const { clear } = useCart();
  const [state, setState] = useState({ phase: "checking" });

  useEffect(() => {
    const orderNumber =
      new URLSearchParams(window.location.search).get("order") || "";

    if (!orderNumber) return setState({ phase: "unknown" });

    let stopped = false;
    let timer;
    const started = Date.now();

    const check = async () => {
      let res;
      let json = {};

      try {
        res = await fetch(
          apiUrl(
            `/payments/phonepe/orders/${encodeURIComponent(orderNumber)}`
          ),
          {
            credentials: "include",
            cache: "no-store",
            headers: { "X-Order-Token": orderToken(orderNumber) },
          }
        );

        json = await res.json().catch(() => ({}));
      } catch {}

      if (stopped) return;

      if (res?.status === 404)
        return setState({ phase: "unknown", orderNumber });

      const o = json.data;

      if (!res?.ok || !o) {
        if (Date.now() - started < POLL_FOR_MS)
          timer = setTimeout(check, POLL_MS);
        else setState({ phase: "pending", orderNumber });

        return;
      }

      if (o.payment_status === "paid") {
        const purchaseEventKey = `meta_purchase_${o.order_number}`;

        if (
          !sessionStorage.getItem(purchaseEventKey) &&
          typeof window.fbq === "function"
        ) {
          trackMetaEvent(
            "Purchase",
            {
              ...metaItems((o.items || []).map((i) => ({ id: i.id, qty: i.quantity }))),
              value: Number(o.total) || 0,
              currency: "INR",
              order_id: String(o.order_number),
            },
            String(o.order_number)
          );

          sessionStorage.setItem(purchaseEventKey, "true");
        }

        sessionStorage.setItem(
          "Digi Art’s Store_last_order",
          JSON.stringify({
            order_number: o.order_number,
            name: o.name,
            phone: o.phone,
            total: o.total,
            payment_method: "phonepe",
            transaction_id: o.transaction_id,
          })
        );

        forgetOrderToken(o.order_number);
        resetCheckoutAttempt();

        if (isBuyNowOrder(o.order_number)) endBuyNow();
        else clear();

        router.replace("/order-success");
        return;
      }

      if (
        o.payment_status === "failed" ||
        o.payment_status === "expired"
      ) {
        forgetOrderToken(o.order_number);
        resetCheckoutAttempt();
        return setState({ phase: "failed", orderNumber });
      }

      if (o.payment_status === "review")
        return setState({ phase: "review", orderNumber });

      if (Date.now() - started < POLL_FOR_MS) {
        setState({ phase: "checking", orderNumber });
        timer = setTimeout(check, POLL_MS);
      } else {
        setState({
          phase: "pending",
          orderNumber,
          resume: isPhonePePayPage(o.redirect_url)
            ? o.redirect_url
            : "",
        });
      }
    };

    check();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [clear, router]);

  const { phase, orderNumber, resume } = state;

  if (phase === "checking")
    return (
      <div className="success">
        <div
          className="spinner-border text-success mb-3"
          role="status"
        />
        <h1>Confirming your payment…</h1>
        <p>Please don’t close or refresh this page.</p>
      </div>
    );

  if (phase === "failed")
    return (
      <div className="success">
        <div
          className="success__icon"
          aria-hidden
          style={{ background: "#c0392b" }}
        >
          !
        </div>
        <h1>Payment not completed</h1>
        <p>
          No money was taken for order {orderNumber}. If any amount was
          debited, it will be refunded automatically by your bank.
        </p>
        <Link
          href={isBuyNowOrder(orderNumber) ? BUY_NOW_PATH : "/checkout"}
          className="btn"
        >
          Try again
        </Link>
      </div>
    );

  if (phase === "review")
    return (
      <div className="success">
        <div className="success__icon" aria-hidden>
          i
        </div>
        <h1>We’re verifying your payment</h1>
        <p>
          We received a payment for order {orderNumber} that needs a
          quick manual check. Our team will contact you shortly.
        </p>
        <Link href="/products" className="btn">
          Continue shopping
        </Link>
      </div>
    );

  if (phase === "pending")
    return (
      <div className="success">
        <div className="success__icon" aria-hidden>
          …
        </div>
        <h1>Payment is still processing</h1>
        <p>
          We haven’t received a final confirmation for order {orderNumber}
          yet. If money was debited, your order will be confirmed
          automatically once your bank confirms it.
        </p>

        {resume ? (
          <a href={resume} className="btn">
            Complete payment
          </a>
        ) : (
          <button
            type="button"
            className="btn"
            onClick={() => window.location.reload()}
          >
            Check again
          </button>
        )}
      </div>
    );

  return (
    <div className="success">
      <h1>We couldn’t find this payment</h1>
      <p>
        If you just paid, please check your email or contact us with
        your order number.
      </p>
      <Link href="/products" className="btn">
        Continue shopping
      </Link>
    </div>
  );
}
