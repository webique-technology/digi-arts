const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://digiarts.co.in";
export default function robots() {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api"] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
