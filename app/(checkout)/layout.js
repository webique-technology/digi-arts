import CartProvider from "@/components/CartProvider";
import AuthProvider from "@/components/AuthProvider";

export const metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

// Standalone checkout: no site header/footer, just the checkout sheet.
export default function CheckoutLayout({ children }) {
  return (
    <CartProvider>
      <AuthProvider redirectOnLogin={null}>{children}</AuthProvider>
    </CartProvider>
  );
}
