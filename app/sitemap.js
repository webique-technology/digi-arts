import { getPublic } from "@/lib/api";
import { categoryHref, getCategoryTree } from "@/lib/catalog";
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://digiarts.co.in";

export default async function sitemap() {
  const [res, blogRes, tree] = await Promise.all([
    getPublic("/products?limit=1000", 3600),
    getPublic("/blogs?limit=50", 3600),
    getCategoryTree(3600),
  ]);
  const products = (res?.data || []).map((p) => ({
    url: `${SITE}/products/${p.slug}`,
    lastModified: p.updated_at || p.updatedAt,
  }));
  const blogs = (blogRes?.data || []).map((b) => ({
    url: `${SITE}/blog/${b.slug}`,
    lastModified: b.published_at,
  }));
  // Only categories that have products, so the sitemap never points at empty pages
  const categories = (tree || [])
    .flatMap((c) => [c, ...(c.children || [])])
    .filter((c) => c.product_count > 0)
    .map((c) => ({ url: `${SITE}${categoryHref(c.slug)}`, lastModified: c.updatedAt }));
  return [
    { url: SITE, lastModified: new Date() },
    { url: `${SITE}/products` },
    { url: `${SITE}/blog` },
    ...categories,
    ...products,
    ...blogs,
  ];
}
