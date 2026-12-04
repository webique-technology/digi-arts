"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { adminFetch } from "@/lib/api";
import { smallImage } from "@/lib/images";
import { useAdmin } from "./AdminProvider";
import ImageDropzone from "./ImageDropzone";
import { FeatureList, SpecTable, toSpecRows } from "./ProductDetailsEditors";

const SEO_DESC_LENGTH = 160;

// Plain-text description trimmed to a search-snippet length, cut at a word boundary
const seoDescription = (text = "") => {
  const plain = String(text).replace(/\s+/g, " ").trim();
  if (plain.length <= SEO_DESC_LENGTH) return plain;
  return plain.slice(0, SEO_DESC_LENGTH).replace(/\s+\S*$/, "") + "…";
};

export default function ProductForm({ product }) {
  const router = useRouter();
  const { toast, onError } = useAdmin();
  const [cats, setCats] = useState([]);
  const [f, setF] = useState({
    title: product?.title || "",
    category_id: product?.category_id ? String(product.category_id) : "",
    subcategory_id: product?.subcategory_id ? String(product.subcategory_id) : "",
    price: product?.price ?? "",
    sale_price: product?.sale_price ?? "",
    stock: product?.stock ?? 0,
    status: String(product?.status ?? 1),
    is_bestseller: String(product?.is_bestseller ?? 0),
    description: product?.description || "",
    meta_title: product?.meta_title || product?.title || "",
    meta_description: product?.meta_description || seoDescription(product?.description),
  });
  // SEO fields follow title/description until the admin edits them
  const [seoCustom, setSeoCustom] = useState({
    meta_title: !!product?.meta_title && product.meta_title !== product.title,
    meta_description:
      !!product?.meta_description && product.meta_description !== seoDescription(product.description),
  });
  const [features, setFeatures] = useState(() => (product?.features?.length ? product.features : [""]));
  const [specs, setSpecs] = useState(() => {
    const rows = toSpecRows(product?.specifications);
    return rows.length ? rows : [{ label: "", value: "" }];
  });
  const existing = (product?.images || []).map((im) => ({
    key: `e${im.id}`,
    existingId: im.id,
    url: smallImage(im.image_path, im.variants),
  }));
  const [items, setItems] = useState(existing);
  const [primary, setPrimary] = useState(() => {
    const p = (product?.images || []).find((i) => Number(i.is_primary) === 1);
    return p ? `e${p.id}` : existing[0]?.key || "";
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminFetch("/admin/categories")
      .then((r) => setCats(r.data || []))
      .catch(onError);
  }, [onError]);
  const topCats = cats.filter((c) => !c.parent_id);
  const subCats = cats.filter((c) => f.category_id && String(c.parent_id) === f.category_id);
  const pickCategory = (e) => setF((s) => ({ ...s, category_id: e.target.value, subcategory_id: "" }));

  const set = (k) => (e) => {
    const value = e.target.value;
    if (k === "meta_title" || k === "meta_description") {
      setSeoCustom((c) => ({ ...c, [k]: value !== "" }));
    }
    setF((s) => ({
      ...s,
      [k]: value,
      ...(k === "title" && !seoCustom.meta_title ? { meta_title: value } : {}),
      ...(k === "description" && !seoCustom.meta_description ? { meta_description: seoDescription(value) } : {}),
    }));
  };
  const restoreSeo = (k) => () => {
    if (f[k].trim()) return;
    setF((s) => ({ ...s, [k]: k === "meta_title" ? s.title : seoDescription(s.description) }));
  };

  const validate = () => {
    const e = {};
    if (!f.title.trim()) e.title = "Title is required";
    if (!f.category_id) e.category_id = "Choose a category";
    else if (subCats.length && !f.subcategory_id) e.subcategory_id = "Choose a subcategory";
    if (f.price === "" || Number(f.price) < 0) e.price = "Enter a valid price";
    if (f.sale_price !== "" && Number(f.sale_price) >= Number(f.price))
      e.sale_price = "Sale price must be lower than price";
    if (Number(f.stock) < 0) e.stock = "Stock cannot be negative";
    if (!items.length) e.images = "Add at least one image";
    if (specs.some((r) => !!r.label.trim() !== !!r.value.trim()))
      e.specifications = "Fill in both the name and value for each specification";
    return e;
  };

  async function submit(ev) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    fd.append("features", JSON.stringify(features.map((x) => x.trim()).filter(Boolean)));
    fd.append(
      "specifications",
      JSON.stringify(specs.map((r) => ({ label: r.label.trim(), value: r.value.trim() })).filter((r) => r.label && r.value)),
    );
    let n = 0;
    const order = [];
    const tok = {};
    items.forEach((it) => {
      if (it.file) {
        fd.append("images[]", it.file);
        tok[it.key] = `n${n++}`;
      } else {
        tok[it.key] = `e${it.existingId}`;
      }
      order.push(tok[it.key]);
    });
    fd.append("image_order", JSON.stringify(order));
    fd.append("primary_image", tok[primary] || order[0] || "");
    if (product) {
      const keep = new Set(
        items.filter((i) => !i.file).map((i) => i.existingId),
      );
      fd.append(
        "delete_images",
        JSON.stringify(
          (product.images || []).map((i) => i.id).filter((id) => !keep.has(id)),
        ),
      );
    }

    setBusy(true);
    try {
      await adminFetch(
        product ? `/admin/products/${product.id}` : "/admin/products",
        { method: "POST", body: fd },
      );
      toast(product ? "Product updated" : "Product created");
      router.push("/admin/products");
    } catch (err) {
      if (err.status === 422 && err.errors) setErrors(err.errors);
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  const Err = ({ k }) =>
    errors[k] ? <div className="field__error">{errors[k]}</div> : null;

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <div className="panel__head">
        <div className="panel__title">
          <Link href="/admin/products" className="iconbtn" aria-label="Back to products" title="Back to products">
            <FiArrowLeft aria-hidden="true" />
          </Link>
          <h1>{product ? "Edit product" : "Add product"}</h1>
        </div>
      </div>
      <div className="form-grid">
        <div className="field full">
          <label htmlFor="title">Title *</label>
          <input id="title" value={f.title} onChange={set("title")} />
          <Err k="title" />
        </div>
        <div className="field">
          <label htmlFor="cat">Category *</label>
          <select id="cat" value={f.category_id} onChange={pickCategory} aria-invalid={!!errors.category_id}>
            <option value="">— Choose —</option>
            {topCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {Number(c.status) ? "" : " (inactive)"}
              </option>
            ))}
          </select>
          <Err k="category_id" />
        </div>
        <div className="field">
          <label htmlFor="subcat">Subcategory{subCats.length ? " *" : ""}</label>
          <select
            id="subcat"
            value={f.subcategory_id}
            onChange={set("subcategory_id")}
            disabled={!subCats.length}
            aria-invalid={!!errors.subcategory_id}
          >
            <option value="">
              {!f.category_id ? "Choose a category first" : subCats.length ? "— Choose —" : "No subcategories"}
            </option>
            {subCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {Number(c.status) ? "" : " (inactive)"}
              </option>
            ))}
          </select>
          <Err k="subcategory_id" />
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" value={f.status} onChange={set("status")}>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="best">Best seller (shown on home page)</label>
          <select
            id="best"
            value={f.is_bestseller}
            onChange={set("is_bestseller")}
          >
            <option value="0">No</option>
            <option value="1">Yes</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="price">Price (₹) *</label>
          <input
            id="price"
            type="number"
            min="0"
            step="0.01"
            value={f.price}
            onChange={set("price")}
          />
          <Err k="price" />
        </div>
        <div className="field">
          <label htmlFor="sale">Sale price (₹)</label>
          <input
            id="sale"
            type="number"
            min="0"
            step="0.01"
            value={f.sale_price}
            onChange={set("sale_price")}
          />
          <Err k="sale_price" />
        </div>
        <div className="field">
          <label htmlFor="stock">Stock</label>
          <input
            id="stock"
            type="number"
            min="0"
            value={f.stock}
            onChange={set("stock")}
          />
          <Err k="stock" />
        </div>
        <div className="field full">
          <label htmlFor="desc">Description</label>
          <textarea
            id="desc"
            value={f.description}
            onChange={set("description")}
          />
        </div>
        <div className="field full">
          <label>
            Product features <small>(one point per line, shown as a checklist)</small>
          </label>
          <FeatureList items={features} onChange={setFeatures} error={errors.features} />
        </div>
        <div className="field full">
          <label>
            Product specifications <small>(shown as a table)</small>
          </label>
          <SpecTable rows={specs} onChange={setSpecs} error={errors.specifications} />
        </div>
        <div className="field full">
          <label>
            Images *{" "}
            <small>(first image is used if no primary is chosen)</small>
          </label>
          <ImageDropzone
            items={items}
            onChange={setItems}
            primary={primary}
            onPrimary={setPrimary}
            onReject={(m) => toast(m, "error")}
          />
          <Err k="images" />
        </div>
        <div className="field">
          <label htmlFor="mt">SEO title</label>
          <input
            id="mt"
            value={f.meta_title}
            onChange={set("meta_title")}
            onBlur={restoreSeo("meta_title")}
            maxLength={200}
          />
          <small className="field__hint">
            {seoCustom.meta_title ? "Custom" : "Same as product title"} · {f.meta_title.length}/60
          </small>
        </div>
        <div className="field">
          <label htmlFor="md">SEO description</label>
          <input
            id="md"
            value={f.meta_description}
            onChange={set("meta_description")}
            onBlur={restoreSeo("meta_description")}
            maxLength={300}
          />
          <small className="field__hint">
            {seoCustom.meta_description ? "Custom" : "From product description"} · {f.meta_description.length}/{SEO_DESC_LENGTH}
          </small>
        </div>
      </div>
      <button className="btn" disabled={busy}>
        {busy ? "Saving…" : product ? "Update product" : "Create product"}
      </button>
    </form>
  );
}
