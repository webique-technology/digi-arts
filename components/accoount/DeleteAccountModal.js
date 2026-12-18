"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Modal } from "react-bootstrap";
import { RiCloseLine, RiDeleteBin6Line, RiErrorWarningLine, RiLockPasswordLine } from "react-icons/ri";
import { apiFetch } from "@/lib/api";
import useCountdown, { formatWait } from "@/lib/useCountdown";

const STATUS_LABEL = { new: "Placed", confirmed: "Confirmed", shipped: "Shipped" };

const maskPhone = (p = "") => (p.length >= 4 ? `+91 ••••• •${p.slice(-4)}` : p);

export default function DeleteAccountModal({ show, onHide, phone, onDeleted }) {
  const [step, setStep] = useState("check"); // check | blocked | confirm | otp
  const [openOrders, setOpenOrders] = useState([]);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, startWait] = useCountdown();

  useEffect(() => {
    if (!show) return;
    setStep("check");
    setOtp("");
    setError("");
    apiFetch("/auth/account/deletion")
      .then((r) => {
        const open = r.data?.open_orders || [];
        setOpenOrders(open);
        setStep(open.length ? "blocked" : "confirm");
      })
      .catch((err) => {
        setError(err.status ? err.message : "Can't reach the server. Please try again.");
        setStep("confirm");
      });
  }, [show]);

  const call = async (fn) => {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      if (err.status === 409 && err.errors?.open_orders) {
        setOpenOrders(err.errors.open_orders);
        setStep("blocked");
      } else if (err.status === 429 && err.errors?.retry_after) {
        startWait(err.errors.retry_after);
        setError(err.message);
      } else {
        setError(err.status ? err.message : "Can't reach the server. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  const sendOtp = () =>
    call(async () => {
      const r = await apiFetch("/auth/account/deletion/otp", { method: "POST" });
      setStep("otp");
      setOtp("");
      startWait(r.data?.resend_after || 30);
    });

  const remove = (e) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(otp)) {
      setError("Enter the OTP sent to your phone.");
      return;
    }
    call(async () => {
      await apiFetch("/auth/account", { method: "DELETE", body: { otp } });
      onDeleted();
    });
  };

  return (
    <Modal
      show={show}
      onHide={busy ? undefined : onHide}
      centered
      className="account-address-modal delete-account-modal"
      aria-labelledby="delete-account-title"
    >
      <div className="delete-account-modal__body">
        <button type="button" className="delete-account-modal__close" onClick={onHide} disabled={busy} aria-label="Close">
          <RiCloseLine aria-hidden="true" />
        </button>

        <span className={`delete-account-modal__icon${step === "blocked" ? " is-warn" : ""}`} aria-hidden="true">
          {step === "blocked" ? <RiErrorWarningLine /> : step === "otp" ? <RiLockPasswordLine /> : <RiDeleteBin6Line />}
        </span>

        {step === "check" && (
          <>
            <h2 id="delete-account-title" className="delete-account-modal__title">Delete your account?</h2>
            <p className="delete-account-modal__text" role="status">Checking your orders…</p>
          </>
        )}

        {step === "blocked" && (
          <>
            <h2 id="delete-account-title" className="delete-account-modal__title">You have orders in progress</h2>
            <p className="delete-account-modal__text">
              You can delete your account once these are delivered or cancelled, so we can keep you updated on them.
            </p>
            <ul className="delete-account-modal__orders">
              {openOrders.map((o) => (
                <li key={o.order_number}>
                  <span>#{o.order_number}</span>
                  <span className={`delete-account-modal__status is-${o.status}`}>{STATUS_LABEL[o.status] || o.status}</span>
                </li>
              ))}
            </ul>
            <div className="delete-account-modal__actions">
              <button type="button" className="account-btn account-btn--outline" onClick={onHide}>Close</button>
              <Link href="/account/orders" className="account-btn" onClick={onHide}>View my orders</Link>
            </div>
          </>
        )}

        {step === "confirm" && (
          <>
            <h2 id="delete-account-title" className="delete-account-modal__title">Delete your account?</h2>
            <p className="delete-account-modal__text">This can&rsquo;t be undone. Deleting your account will:</p>
            <ul className="delete-account-modal__list">
              <li>Remove your profile and all saved addresses</li>
              <li>Sign you out on every device</li>
              <li>Keep past order records, which we need for invoices and returns</li>
            </ul>
            <p className="delete-account-modal__text">
              To confirm it&rsquo;s you, we&rsquo;ll send an OTP to <strong>{maskPhone(phone)}</strong>.
            </p>
            {error && <div className="delete-account-modal__error" role="alert">{error}</div>}
            <div className="delete-account-modal__actions">
              <button type="button" className="account-btn account-btn--outline" onClick={onHide} disabled={busy}>Keep my account</button>
              <button type="button" className="account-btn account-btn--danger" onClick={sendOtp} disabled={busy || wait > 0}>
                {busy ? "Sending…" : wait > 0 ? `Send OTP in ${formatWait(wait)}` : "Send OTP"}
              </button>
            </div>
          </>
        )}

        {step === "otp" && (
          <form onSubmit={remove} noValidate>
            <h2 id="delete-account-title" className="delete-account-modal__title">Enter the OTP</h2>
            <p className="delete-account-modal__text">
              We sent a code to <strong>{maskPhone(phone)}</strong>. Entering it deletes your account permanently.
            </p>
            <label htmlFor="delete-otp" className="visually-hidden">One-time password</label>
            <input
              id="delete-otp"
              className="delete-account-modal__otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="••••••"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "delete-otp-error" : undefined}
              autoFocus
            />
            {error && <div id="delete-otp-error" className="delete-account-modal__error" role="alert">{error}</div>}
            <button type="button" className="delete-account-modal__resend" onClick={sendOtp} disabled={busy || wait > 0}>
              {wait > 0 ? `Resend OTP in ${formatWait(wait)}` : "Resend OTP"}
            </button>
            <div className="delete-account-modal__actions">
              <button type="button" className="account-btn account-btn--outline" onClick={onHide} disabled={busy}>Cancel</button>
              <button type="submit" className="account-btn account-btn--danger" disabled={busy || otp.length < 4}>
                {busy ? "Deleting…" : "Delete my account"}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
