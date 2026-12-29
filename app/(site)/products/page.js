import { Suspense } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import Link from "next/link";

import FilterBar from "@/components/FilterBar";
import Pagination from "@/components/Pagination";
import ExploreCategories from "@/components/ExploreCategories";
import { Col, Row } from "react-bootstrap";
import ProductCard from "@/components/ProductCard";
import MessagePopup from "@/components/MessagePopup";
import { getPublicResult } from "@/lib/api";
import Breadcrumbs from "@/components/Breadcrumbs";
import {
  DEMO_CATEGORIES,
  categoryHref,
  findCategory,
  getCategoryTiles,
  getCategoryTree,
  getDemoProducts,
  isCatalogUnavailable,
} from "@/lib/catalog";



const titleCase = (s = "") =>
  s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const BANNER_IMAGES = {
  "ganesh-festival": "/images/inner-banner/2_result.webp",
  "diwali-festival": "/images/inner-banner/1_result.webp",
  "makar-sankranti": "/images/inner-banner/3_result.webp",
  "packaging-box": "/images/inner-banner/4_result.webp",
  "independence-day": "/images/inner-banner/5_result.webp",
  "christmas-day": "/images/inner-banner/6_result.webp",
  "wax-candle": "/images/inner-banner/8_result.webp",
  "valentine-day": "/images/inner-banner/7_result.webp",
  "wall-hanging": "/images/inner-banner/9_result.webp",
  "table-standee": "/images/inner-banner/8_result.webp",
  "bamboo-products": "/images/inner-banner/10_result.webp",
};

const str = (v) => (typeof v === "string" ? v : "");

export async function generateMetadata(props) {
  const searchParams = (await props.searchParams) || {};
  const slug = str(searchParams.category);
  const filtered = ["min", "max", "sort", "q", "in_stock", "bestseller"].some((k) => searchParams[k]);
  const base = { robots: filtered ? { index: false, follow: true } : undefined };

  if (!slug) {
    return {
      ...base,
      title: searchParams.bestseller === "1" ? "Best Sellers" : "Shop All",
      description: "Browse the full Digi Art’s Store collection. Filter by category, price and more.",
      alternates: { canonical: "/products" },
    };
  }

  const { category, parent } = findCategory(await getCategoryTree(), slug);
  const name = category?.name || titleCase(slug);
  return {
    ...base,
    title: category?.meta_title || (parent ? `${name} – ${parent.name}` : name),
    description:
      category?.meta_description ||
      category?.description ||
      `Shop ${name}${parent ? ` from our ${parent.name} collection` : ""} at Digi Art’s Store.`,
    alternates: { canonical: categoryHref(slug) },
  };
}

// Top-level categories with products, each with its non-empty subcategories
const filterCategories = (tree) =>
  tree
    .filter((c) => c.product_count > 0)
    .map((c) => ({ ...c, children: (c.children || []).filter((s) => s.product_count > 0) }));

export default async function ProductsPage(props) {
  const searchParams = (await props.searchParams) || {};
  const limit = 16;
  const sortBy = searchParams.sort || (searchParams.category ? "featured" : "name_asc");

  const qs = new URLSearchParams({ limit: String(limit) });
  for (const key of ["category", "q", "min", "max", "in_stock", "bestseller", "page"]) {
    if (typeof searchParams[key] === "string" && searchParams[key]) qs.set(key, searchParams[key]);
  }
  if (sortBy !== "featured") qs.set("sort", sortBy);

  const [result, tree] = await Promise.all([getPublicResult(`/products?${qs}`, 0), getCategoryTree()]);
  const offline = isCatalogUnavailable(result);
  const demo = offline ? getDemoProducts(searchParams, limit, sortBy) : null;

  const products = offline ? demo.products : result.data || [];
  const total = offline ? demo.total : result.meta?.total || 0;
  const totalPages = offline ? demo.pages : result.meta?.pages || 1;
  const currentPage = offline ? demo.page : result.meta?.page || 1;
  const categories = tree ? filterCategories(tree) : DEMO_CATEGORIES;

  const slug = str(searchParams.category);
  const { category: current, parent } = findCategory(tree, slug);
  const top = parent || current;
  const isBestSeller = searchParams.bestseller === "1";

  const bannerImage = isBestSeller
    ? "/images/inner-banner/best-sellar.png"
    : BANNER_IMAGES[top?.slug || slug] ||
      "/images/inner-banner/all-product.png";

  const heading = current?.name || (slug ? titleCase(slug) : searchParams.bestseller === "1" ? "Best Sellers" : "All Products");
  const crumbs = [
    { label: "Home", href: "/" },
    { label: "Products", href: "/products" },
    parent && { label: parent.name, href: categoryHref(parent.slug) },
    slug && { label: heading },
    !slug && searchParams.bestseller === "1" && { label: "Best Sellers" },
  ].filter(Boolean);
  if (crumbs.length === 2) crumbs[1] = { label: "Products" };

  // Chips: a parent shows its subcategories; a subcategory shows its siblings
  const chipParent = top && (top.children || []).some((c) => c.product_count > 0) ? top : null;
  const chips = chipParent ? chipParent.children.filter((c) => c.product_count > 0) : [];

  const exploreTiles = await getCategoryTiles(tree);

  return (
    <section className="collection position-relative">
      {offline && (
        <MessagePopup
          title="Demo catalog preview"
          text="The store API is offline. Sample products can be added to the preview cart; checkout is disabled."
          duration={5000}
        />
      )}
     <div className="collection__banner2">
  <img
    src={bannerImage}
    alt={`${heading} banner`}
    className="collection__banner2-img"
  />

  <div className="collection__banner2-content position-relative z-3">
    {/* existing banner content */}
  </div>
</div>

      <div className="container collection__head">
        <Breadcrumbs items={crumbs} />
        <h1 className="collection__heading">{heading}</h1>
        {current?.description && <p className="collection__intro">{current.description}</p>}
        {chips.length > 0 && (
          <nav className="subcats" aria-label={`${chipParent.name} categories`}>
            <Link href={categoryHref(chipParent.slug)} className={`subcats__chip ${current?.slug === chipParent.slug ? "is-active" : ""}`}>
              All {chipParent.name}
              <span>{chipParent.product_count}</span>
            </Link>
            {chips.map((c) => (
              <Link key={c.slug} href={categoryHref(c.slug)} className={`subcats__chip ${current?.slug === c.slug ? "is-active" : ""}`}>
                {c.name}
                <span>{c.product_count}</span>
              </Link>
            ))}
          </nav>
        )}
      </div>

      <div className="container pb-4 pb-md-5 pt-3">
        <div className="row g-4">
          <div className="col-12 col-md-4 col-lg-3 flex-shrink-0">
            <Suspense fallback={null}>
              <FilterBar categories={categories} total={total} />
            </Suspense>
          </div>

          <div className="col-12 col-md-8 col-lg-9 flex-grow-1">
            {products.length > 0 ? (
              <>
                <Row className="g-4">
                  {products.map((p) => (
                    <Col xs={6} md={4} key={p.id}>
                      <ProductCard p={p} preview={offline} />
                    </Col>
                  ))}
                </Row>

                <Pagination
                  page={currentPage}
                  pages={totalPages}
                  params={searchParams}
                />
              </>
            ) : (
              <p className="empty">No products match your filters.</p>
            )}
          </div>
        </div>
      </div>
      <ExploreCategories items={exploreTiles || undefined} />
    </section>
  );
}
