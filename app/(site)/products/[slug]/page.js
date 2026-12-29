import { notFound } from "next/navigation";
import MetaViewContent from "@/components/MetaViewContent";
import { descriptionHtml, stripHtml, truncate, finalPrice, isOnSale, SITE } from "@/lib/utils";
import ProductGallery from "@/components/ProductGallery";
import ProductCard from "@/components/ProductCard";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { getPublicResult, imageUrl } from "@/lib/api";
import { DEMO_PRODUCTS, categoryHref, isCatalogUnavailable } from "@/lib/catalog";
import MessagePopup from "@/components/MessagePopup";
// import ProductBuyBoxSticky from "@/components/ProductBuyBoxSticky";
import ProductBuyBox from "@/components/ProductBuyBox";

export const revalidate = 15;

// Image URLs may already be absolute (R2 image Worker) or site-relative
const absoluteUrl = (u) => (!u || /^https?:/.test(u) ? u : `${SITE || ""}${u}`);

function resolveImagePath(img) {
  const rawPath = img && typeof img === "object" ? img.image_path || img.src : img;
  return typeof rawPath === "string" ? imageUrl(rawPath) : "";
}

// Product from the API; falls back to the bundled demo catalog only when the API is unreachable.
async function loadProduct(slug) {
  const res = await getPublicResult(`/products/${encodeURIComponent(slug)}`);
  if (!isCatalogUnavailable(res)) return { product: res.data, offline: false };
  return { product: DEMO_PRODUCTS.find((item) => item.slug === slug) || null, offline: true };
}

async function loadRelated(product, offline) {
  if (offline) {
    return DEMO_PRODUCTS.filter(
      (item) => item.slug !== product.slug && item.category_slug === product.category_slug,
    ).slice(0, 4);
  }
  const res = await getPublicResult(`/products/${encodeURIComponent(product.slug)}/related`);
  return res.data || [];
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const { product: p } = await loadProduct(resolvedParams.slug);

  if (!p) return { title: "Product not found", robots: { index: false } };

  const title = p.meta_title || p.title || p.name || "Product Details";
  const description =
    p.meta_description ||
    truncate(stripHtml(p.description || "")) ||
    `Buy ${title} at Digi Art’s Store`;

  const rawImage =
    p.primary_image ||
    p.image ||
    (Array.isArray(p.images) && p.images.length > 0
      ? p.images[0].image_path || p.images[0]
      : null);

  const mainImageUrl = resolveImagePath(rawImage);

  return {
    title,
    description,
    alternates: { canonical: `/products/${p.slug || p.id}` },
    openGraph: {
      title,
      description,
      images: [{ url: absoluteUrl(mainImageUrl) }],
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ProductPage({ params }) {
  const resolvedParams = await params;
  const { product: p, offline } = await loadProduct(resolvedParams.slug);

  if (!p) notFound();

  const title = p.title || p.name || "Product";
  const slug = p.slug || String(p.id);
  const inStock = Number(p.stock) > 0;
  const url = `${SITE || ""}/products/${slug}`;

  const rawList = p.images?.length
    ? p.images
    : p.primary_image
      ? [{ image_path: p.primary_image, variants: p.primary_image_variants }]
      : p.image
        ? [{ image_path: p.image }]
        : [];

  const productImages = rawList.map((item, index) => {
    const rawPath = typeof item === "object" ? item.image_path : item;
    const isVideo =
      (typeof item === "object" &&
        (item.type === "video" || item.media_type === "video")) ||
      /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(rawPath);

    return {
      id: item.id || index + 1,
      image_path: resolveImagePath(rawPath),
      variants: item?.variants || null,
      type: isVideo ? "video" : "image",
      is_primary: index === 0,
    };
  });

  const price = Number(finalPrice(p)) || 0;
  const originalPrice = isOnSale(p) ? Number(p.price) : null;
  const discountPercent = originalPrice
    ? Math.round(((originalPrice - price) / originalPrice) * 100)
    : 0;

  const categoryName =
    typeof p.category === "object" && p.category?.name
      ? p.category.name
      : p.category_name || "";

  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: title,
    image: productImages.map((i) => absoluteUrl(i.image_path)),
    description: stripHtml(p.description || ""),
    sku: String(p.id),
    ...(categoryName && { category: [categoryName, p.subcategory_name].filter(Boolean).join(" > ") }),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "INR",
      price: String(price),
      availability: inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
  };
  const relatedProducts = await loadRelated(p, offline);
  const features = (p.features || []).filter(Boolean);
  // Rows of { label, value }; older data stored a plain object
  const specifications = Array.isArray(p.specifications)
    ? p.specifications
    : Object.entries(p.specifications || {}).map(([label, value]) => ({ label, value }));

  return (
    <>
      <JsonLd data={productLd} />
      <MetaViewContent
        productId={p.id}
        price={price}
      />
      <main className="product-detail-page py-3">
        <div className="container px-lg-5">
          {offline && (
            <MessagePopup
              title="Demo catalog preview"
              text="The store API is offline. Sample products can be added to the preview cart; checkout is disabled."
              duration={5000}
            />
          )}

          <Breadcrumbs
            className="detail-breadcrumb mb-4 py-2"
            items={[
              { label: "Home", href: "/" },
              { label: "Products", href: "/products" },
              categoryName && { label: categoryName, href: p.category_slug ? categoryHref(p.category_slug) : "/products" },
              p.subcategory_name && { label: p.subcategory_name, href: categoryHref(p.subcategory_slug) },
              { label: title },
            ]}
          />

          {/* 3-Column Product Showcase */}
          <article className="row g-4 align-items-start">
            {/* 1. Left Gallery (Thumbnails below big image) */}
            <div
              className="col-12 col-md-5 col-xl-4 sticky-md-top z-3"
              style={{ top: "85px" }}
            >
              <ProductGallery
                images={productImages}
                title={title}
                badge="FESTIVE EDITION"
              />
            </div>

            {/* 2. Middle Details Column */}
            <div className="col-12 col-md-7 col-xl-5">
              <h1 className="fw-medium product-title  mt-1 mb-2" style={{ fontSize: "1.40rem" }}>
                {title}
              </h1>
              
              {/* Rating + Social Proof */}
              {/* <div className="d-flex align-items-center gap-2 mb-3 small">
                <span className="text-warning">★★★★☆</span>
                <span className="fw-semibold text-dark">4.8</span>
                <span className="text-muted">| 142 ratings</span>
              </div> */}

              <hr className="my-2 text-muted opacity-25" />

              {/* Main Price */}
              <div className="my-3">
                <div className="d-flex align-items-baseline gap-2">
                  {discountPercent > 0 && (
                    <span className="text-danger fs-4 fw-bold">
                      -{discountPercent}%
                    </span>
                  )}
                  <span className="fs-3 fw-bold text-dark">
                    ₹{price.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="small text-muted">
                  {originalPrice && (
                    <>
                      M.R.P.: <del>₹{originalPrice.toLocaleString("en-IN")}</del>{" "}
                    </>
                  )}
                  <span className={originalPrice ? "ms-2" : ""}>Inclusive of all taxes</span>
                </div>
              </div>

              {/* Product Highlights Card */}
              <div className="card border rounded-3 p-3 my-3">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <strong className="small text-dark">
                    Product Description
                  </strong>
                </div>
                {p.description && (
                  <div className="small text-muted product-desc" dangerouslySetInnerHTML={{ __html: descriptionHtml(p.description) }} />
                )}
                {features.length > 0 && (
                  <>
                    <hr className="my-4 text-muted opacity-25" />
                    <strong className="small text-dark mb-2">Product Features</strong>
                    <div className="small text-muted">
                      <ul className="features-list mb-0">
                        {features.map((feature, index) => (
                          <li key={index} className="mb-1">
                            {feature}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}

                {specifications.length > 0 && (
                  <>
                    <hr className="my-4 text-muted opacity-25" />
                    <strong className="small text-dark mb-2">Product Specifications</strong>
                    <div className="small text-muted">
                      <div className="specifications-table">
                        {specifications.map((row, index) => (
                          <div className="specification-row" key={index}>
                            <span className="specification-label">{row.label}</span>
                            <span className="specification-value">{row.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* 3. Right Sticky Buy Box */}
            <div
              className="col-12 col-xl-3 sticky-xl-top z-3"
              style={{ top: "85px" }}
            >
              <ProductBuyBox product={p} price={price} inStock={inStock} preview={offline} />
            </div>
          </article>
        </div>
      </main>

      {relatedProducts.length > 0 && (
  <section className="container px-lg-5 py-5">
    <h2 className="explore__title mb-4">Related Products</h2>
    <div className="row g-3">
      {relatedProducts.map((product) => (
        <div key={product.id} className="col-6 col-md-4 col-lg-3">
          <ProductCard product={product} preview={offline} />
        </div>
      ))}
    </div>
  </section>
)}
    </>
  );
}
