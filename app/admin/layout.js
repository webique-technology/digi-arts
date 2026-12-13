import { Manrope } from "next/font/google";

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-admin-body",
  display: "swap",
});

export const metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminRoot({ children }) {
  return <div className={`admin-root ${sans.variable}`}>{children}</div>;
}
