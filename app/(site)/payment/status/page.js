import PaymentStatus from "@/components/PaymentStatus";
export const metadata = { title: "Payment status", robots: { index: false } };
export default function PaymentStatusPage() {
  return (
    <section className="section">
      <div className="container">
        <PaymentStatus />
      </div>
    </section>
  );
}
