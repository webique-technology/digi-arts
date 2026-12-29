
"use client";

import { useEffect, useRef } from "react";
import { trackMetaEvent } from "@/lib/metaPixel";

export default function MetaViewContent({ productId, price }) {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;

    tracked.current = true;

    trackMetaEvent("ViewContent", {
      content_ids: [String(productId)],
      content_type: "product",
      contents: [
        {
          id: String(productId),
          quantity: 1,
        },
      ],
      value: Number(price),
      currency: "INR",
    });
  }, [productId, price]);

  return null;
}
