"use client";
import { useEffect, useState } from "react";
import { formatDeliveryDate, isPincode, savePincode, savedPincode, useDeliveryEstimate } from "@/lib/delivery";

// Pincode box on the product page: delivery date and COD availability for that pincode
export default function DeliveryCheck() {
  const [input, setInput] = useState("");
  const [pincode, setPincode] = useState("");
  const { loading, data, error } = useDeliveryEstimate(pincode);

  useEffect(() => {
    const saved = savedPincode();
    if (isPincode(saved)) {
      setInput(saved);
      setPincode(saved);
    }
  }, []);

  const check = (e) => {
    e.preventDefault();
    if (!isPincode(input)) return;
    savePincode(input);
    setPincode(input);
  };

  return (
    <div className="delivery-check">
      <form className="delivery-check__form" onSubmit={check}>
        <label htmlFor="delivery-pincode" className="delivery-check__label">Check delivery</label>
        <div className="delivery-check__row">
          <input
            id="delivery-pincode"
            inputMode="numeric"
            maxLength={6}
            placeholder="Enter PIN code"
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/\D/g, ""))}
            autoComplete="postal-code"
          />
          <button type="submit" disabled={!isPincode(input) || loading}>{loading ? "Checking…" : "Check"}</button>
        </div>
      </form>
      <div className="delivery-check__result" aria-live="polite">
        {input.length === 6 && !isPincode(input) && <p className="is-error">Enter a valid 6-digit PIN code</p>}
        {error && <p className="is-error">{error}</p>}
        {data && !data.serviceable && <p className="is-error">Sorry, we don&apos;t deliver to {data.pincode} yet.</p>}
        {data?.serviceable && (
          <p>
            {data.delivery_by ? <>Delivery by <strong>{formatDeliveryDate(data.delivery_by)}</strong></> : "Delivers to this PIN code"}
            {" · "}
            {data.cod_available ? "Cash on delivery available" : "Prepaid only"}
          </p>
        )}
      </div>
    </div>
  );
}
