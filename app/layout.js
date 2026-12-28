import { Inter } from "next/font/google";
import "bootstrap/dist/css/bootstrap.min.css";
import "@/styles/globals.scss";
import { SITE } from "@/lib/utils";
import ImageFallback from "@/components/ImageFallback";
import MetaPixel from "@/components/MetaPixel";

const body = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL(SITE || "https://digiarts.co.in"),
  title: {
    default: "Digi Art’s Store",
    template: "%s | Digi Art’s Store",
  },
  description:
    "DIGI ARTS STORE is a Nashik, Maharashtra-based brand bringing together creative, traditional, and modern decoration products for celebrations across India.",
  openGraph: { siteName: "Digi Art’s Store", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={body.variable}>
      <body suppressHydrationWarning>
        <MetaPixel />
        {children}
        <ImageFallback />
      </body>
    </html>
  );
}
