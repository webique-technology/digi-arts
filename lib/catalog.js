import demoCatalog from "@/data/demoCatalog.json";
import { getPublic } from "@/lib/api";

export const categoryHref = (slug) => `/products?category=${encodeURIComponent(slug)}`;

// Visible categories as a tree (top level with `children`). null when the API is unreachable.
export async function getCategoryTree(revalidate = 60) {
  const res = await getPublic("/categories/tree", revalidate);
  return Array.isArray(res?.data) ? res.data : null;
}

// Images used for top-level categories that have no image uploaded yet
const TILE_FALLBACK_IMAGES = {
  "ganesh-festival": "/images/ganesh-festival-digiart.webp",
  "diwali-festival": "/images/diwali-digiart.webp",
  "independence-day": "/images/independence-day-digiart.webp",
  "makar-sankranti": "/images/makar-sankranti-digiart.webp",
  "packaging-box": "/images/pakaging-box-digiart.webp",
  "christmas-day": "/images/christmas-banner-digiart.webp",
  "valentine-day": "/images/valentine-day-digiart.webp",
  "wax-candle": "/images/decorative-wax-candle-digiart.jpg",
};

const toTile = (c) => {
  const image = c.image || TILE_FALLBACK_IMAGES[c.slug];
  return image ? { label: c.name, image, variants: c.image ? c.image_variants : null, href: categoryHref(c.slug) } : null;
};

// Top-level category tiles for the category sliders. null = use the static fallback.
export async function getCategoryTiles(tree) {
  const cats = tree === undefined ? await getCategoryTree() : tree;
  const tiles = (cats || []).map(toTile).filter(Boolean);
  return tiles.length ? tiles : null;
}

// Finds a category by slug in the tree, with its parent when it is a subcategory
export function findCategory(tree, slug) {
  for (const top of tree || []) {
    if (top.slug === slug) return { category: top, parent: null };
    const sub = (top.children || []).find((c) => c.slug === slug);
    if (sub) return { category: sub, parent: top };
  }
  return { category: null, parent: null };
}

export const DEMO_CATEGORIES = demoCatalog.categories;
export const isDemoCatalogPreviewEnabled =
  process.env.NODE_ENV !== "production";
export const DEMO_PRODUCTS = demoCatalog.products.map((product) => {
  const demoImage = (path) =>
    path ? `/demo-products/${path.split("/").pop()}` : null;
  return {
    ...product,
    primary_image: demoImage(product.primary_image),
    images: product.images.map((image) => ({
      ...image,
      image_path: demoImage(image.image_path),
    })),
  };
});

export const isCatalogUnavailable = (result) =>
  result.status === 0 || result.status >= 500;

const param = (params, key) => {
  const value = params[key];
  return typeof value === "string" ? value : "";
};

const effectivePrice = (product) => Number(product.sale_price ?? product.price);

export function getDemoProducts(params, limit = 16, defaultSort = "name_asc") {
  const category = param(params, "category");
  const query = param(params, "q").trim().toLocaleLowerCase();
  const minValue = param(params, "min");
  const maxValue = param(params, "max");
  const min =
    minValue && Number.isFinite(Number(minValue)) ? Number(minValue) : null;
  const max =
    maxValue && Number.isFinite(Number(maxValue)) ? Number(maxValue) : null;
  const inStock = param(params, "in_stock") === "1";
  const sort = param(params, "sort") || defaultSort;
  const page = Math.max(1, Number.parseInt(param(params, "page"), 10) || 1);

  const filtered = DEMO_PRODUCTS.filter(
    (product) =>
      (!category || product.category_slug === category) &&
      (!query ||
        `${product.title} ${product.description || ""}`
          .toLocaleLowerCase()
          .includes(query)) &&
      (min === null || effectivePrice(product) >= min) &&
      (max === null || effectivePrice(product) <= max) &&
      (!inStock || Number(product.stock) > 0),
  );

  filtered.sort((a, b) => {
    if (sort === "price_asc")
      return (
        effectivePrice(a) - effectivePrice(b) || a.title.localeCompare(b.title)
      );
    if (sort === "price_desc")
      return (
        effectivePrice(b) - effectivePrice(a) || a.title.localeCompare(b.title)
      );
    if (sort === "newest") return b.id - a.id;
    if (sort === "featured")
      return Number(b.is_bestseller) - Number(a.is_bestseller) || b.id - a.id;
    return a.title.localeCompare(b.title);
  });

  const pages = Math.max(1, Math.ceil(filtered.length / limit));
  return {
    products: filtered.slice((page - 1) * limit, page * limit),
    total: filtered.length,
    pages,
    page,
  };
}
