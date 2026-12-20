import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CartProvider from "@/components/CartProvider";
import CartDrawer from "@/components/CartDrawer";
import JsonLd from "@/components/JsonLd";
import BottomNav from "@/components/BottomNav"; // 1. Imported BottomNav
import { WhatsappIcon } from "@/components/Icons";
import { SITE } from "@/lib/utils";
import { SITE_INFO } from "@/data/site";
import AuthProvider from "@/components/AuthProvider";
import { getCategoryTree } from "@/lib/catalog";
import AnnouncementBar from "@/components/AnnouncementBar";
import AccountDeletedNotice from "@/components/AccountDeletedNotice";

export default async function SiteLayout({ children }) {
  const categories = await getCategoryTree();
  return (
    <CartProvider>
      <AuthProvider>
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "Digi Art’s Store",
            url: SITE,
          }}
        />
        <AnnouncementBar />
        <Header categories={categories} />
        <main>{children}</main>
        <Footer />
        <CartDrawer />
        <AccountDeletedNotice />

        {/* 2. Added Mobile Bottom Navigation */}
        <BottomNav />

        {SITE_INFO.whatsapp && (
          <a
            className="whatsapp"
            href={SITE_INFO.whatsapp}
            target="_blank"
            rel="noreferrer"
            aria-label="Chat on WhatsApp"
          >
            <WhatsappIcon />
          </a>
        )}
      </AuthProvider>
    </CartProvider>
  );
}
