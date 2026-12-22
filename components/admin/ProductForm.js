"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiArrowLeft, FiStar, FiZap } from "react-icons/fi";
import { adminFetch, imageUrl } from "@/lib/api";
import { smallImage } from "@/lib/images";
import { mediaKind, youtubeThumb } from "@/lib/media";
import { descriptionHtml, stripHtml } from "@/lib/utils";
import RichTextEditor from "./RichTextEditor";
import { useAdmin } from "./AdminProvider";
import ImageDropzone from "./ImageDropzone";
import { FeatureList, SpecTable, toSpecRows } from "./ProductDetailsEditors";

const SEO_DESC_LENGTH = 160;

// Plain-text description trimmed to a search-snippet length, cut at a word boundary
const seoDescription = (text = "") => {
  const plain = stripHtml(text);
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
    is_deal: String(product?.is_deal ?? 0),
    description: descriptionHtml(product?.description || ""),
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
  const existing = (product?.images || []).map((im) => {
    const kind = mediaKind(im.image_path, im.type);
    return {
      key: `e${im.id}`,
      existingId: im.id,
      kind,
      linked: /^https?:/i.test(im.image_path) ? im.image_path : "",
      url: kind === "youtube" ? youtubeThumb(im.image_path) : kind === "video" ? imageUrl(im.image_path) : smallImage(im.image_path, im.variants),
    };
  });
  const [items, setItems] = useState(existing);
  const [primary, setPrimary] = useState(() => {
    const p = (product?.images || []).find((i) => Number(i.is_primary) === 1);
    return p ? `e${p.id}` : existing[0]?.key || "";
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const snapshot = JSON.stringify([f, features, specs, items.map((i) => i.key), primary]);
  const [initial] = useState(snapshot);
  const dirty = snapshot !== initial;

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
    const links = [];
    items.forEach((it) => {
      if (it.file) {
        fd.append("images[]", it.file);
        tok[it.key] = `n${n++}`;
      } else if (it.link) {
        tok[it.key] = `l${links.length}`;
        links.push({ url: it.link, type: it.kind === "image" ? "image" : "video" });
      } else {
        tok[it.key] = `e${it.existingId}`;
      }
      order.push(tok[it.key]);
    });
    fd.append("image_order", JSON.stringify(order));
    fd.append("media_links", JSON.stringify(links));
    fd.append("primary_image", tok[primary] || order[0] || "");
    if (product) {
      const keep = new Set(
        items.filter((i) => i.existingId).map((i) => i.existingId),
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

  const price = Number(f.price);
  const sale = Number(f.sale_price);
  const offPct = f.sale_price !== "" && price > 0 && sale < price ? Math.round((1 - sale / price) * 100) : 0;
  const slug = useMemo(
    () => product?.slug || f.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "product-name",
    [product?.slug, f.title],
  );
  const active = f.status === "1";
  const best = f.is_bestseller === "1";
  const deal = f.is_deal === "1";
  const errorCount = Object.keys(errors).length;

  return (
    <form className="pform" onSubmit={submit} noValidate>
      <div className="pform__bar">
        <Link href="/admin/products" className="icb" aria-label="Back to products" title="Back to products">
          <FiArrowLeft aria-hidden="true" />
        </Link>
        <div className="pform__title">
          <small>Products</small>
          <h1>{product ? f.title || "Edit product" : "Add product"}</h1>
        </div>
        {errorCount > 0 ? (
          <span className="pform__state is-error">{errorCount === 1 ? "1 field needs attention" : `${errorCount} fields need attention`}</span>
        ) : dirty ? (
          <span className="pform__state">Unsaved changes</span>
        ) : null}
        <Link href="/admin/products" className="btn btn--outline">Discard</Link>
        <button className="btn" disabled={busy}>
          {busy ? "Saving…" : product ? "Save changes" : "Create product"}
        </button>
      </div>

      <div className="pform__grid">
        <div className="pform__main">
          <section className="panel">
            <h2 className="pform__h">Basic details</h2>
            <div className="field">
              <label htmlFor="title">Title *</label>
              <input id="title" value={f.title} onChange={set("title")} aria-invalid={!!errors.title} placeholder="e.g. Shubh Deepawali paper kandil" />
              <Err k="title" />
            </div>
            <div className="field">
              <label id="desc-label" htmlFor="desc" onClick={() => document.getElementById("desc")?.focus()}>Description</label>
              <RichTextEditor id="desc" compact areaClass="product-desc" value={f.description} onChange={(v) => set("description")({ target: { value: stripHtml(v) ? v : "" } })} />
            </div>
          </section>

          <section className="panel">
            <h2 className="pform__h">Media <small>Upload images or add image, video or YouTube links · max 10</small></h2>
            <ImageDropzone
              items={items}
              onChange={setItems}
              primary={primary}
              onPrimary={setPrimary}
              onReject={(m) => toast(m, "error")}
            />
            <Err k="images" />
          </section>

          <section className="panel">
            <h2 className="pform__h">Features <small>One point per line, shown as a checklist</small></h2>
            <FeatureList items={features} onChange={setFeatures} error={errors.features} />
          </section>

          <section className="panel">
            <h2 className="pform__h">Specifications <small>Shown as a table on the product page</small></h2>
            <SpecTable rows={specs} onChange={setSpecs} error={errors.specifications} />
          </section>

          <section className="panel">
            <h2 className="pform__h">Search engine listing</h2>
            <div className="serp" aria-hidden="true">
              <span className="serp__url">digiarts.co.in › products › {slug}</span>
              <span className="serp__title">{f.meta_title || "Product title"}</span>
              <span className="serp__desc">{f.meta_description || "Add a description to show a snippet here."}</span>
            </div>
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="mt">SEO title</label>
                <input id="mt" value={f.meta_title} onChange={set("meta_title")} onBlur={restoreSeo("meta_title")} maxLength={200} />
                <small className="field__hint">
                  {seoCustom.meta_title ? "Custom" : "Same as product title"} · {f.meta_title.length}/60
                </small>
              </div>
              <div className="field full">
                <label htmlFor="md">SEO description</label>
                <textarea id="md" rows={3} value={f.meta_description} onChange={set("meta_description")} onBlur={restoreSeo("meta_description")} maxLength={300} />
                <small className="field__hint">
                  {seoCustom.meta_description ? "Custom" : "From product description"} · {f.meta_description.length}/{SEO_DESC_LENGTH}
                </small>
              </div>
            </div>
          </section>
        </div>

        <aside className="pform__side">
          <section className="panel">
            <h2 className="pform__h">Status</h2>
            <div className="seg" role="radiogroup" aria-label="Status">
              <button type="button" role="radio" aria-checked={active} className={active ? "is-on" : ""} onClick={() => set("status")({ target: { value: "1" } })}>Active</button>
              <button type="button" role="radio" aria-checked={!active} className={!active ? "is-on" : ""} onClick={() => set("status")({ target: { value: "0" } })}>Inactive</button>
            </div>
            <small className="field__hint">{active ? "Visible in the store." : "Hidden from the store."}</small>
            <div className="pform__toggle">
              <span><FiStar aria-hidden="true" />Best seller<small>Shown on the home page</small></span>
              <button type="button" role="switch" aria-checked={best} aria-label="Best seller" className="switch" onClick={() => set("is_bestseller")({ target: { value: best ? "0" : "1" } })}><span /></button>
            </div>
            <div className="pform__toggle">
              <span><FiZap aria-hidden="true" />Deal of the day<small>Shown in Deals of the Day on the home page</small></span>
              <button type="button" role="switch" aria-checked={deal} aria-label="Deal of the day" className="switch" onClick={() => set("is_deal")({ target: { value: deal ? "0" : "1" } })}><span /></button>
            </div>
          </section>

          <section className="panel">
            <h2 className="pform__h">Pricing &amp; stock</h2>
            <div className="field">
              <label htmlFor="price">Price (₹) *</label>
              <input id="price" type="number" min="0" step="0.01" inputMode="decimal" value={f.price} onChange={set("price")} aria-invalid={!!errors.price} />
              <Err k="price" />
            </div>
            <div className="field">
              <label htmlFor="sale">Sale price (₹)</label>
              <input id="sale" type="number" min="0" step="0.01" inputMode="decimal" value={f.sale_price} onChange={set("sale_price")} aria-invalid={!!errors.sale_price} />
              {offPct > 0 && !errors.sale_price && <small className="field__hint pform__off">Shows as {offPct}% off</small>}
              <Err k="sale_price" />
            </div>
            <div className="field">
              <label htmlFor="stock">Stock</label>
              <input id="stock" type="number" min="0" inputMode="numeric" value={f.stock} onChange={set("stock")} aria-invalid={!!errors.stock} />
              {Number(f.stock) <= 3 && !errors.stock && <small className="field__hint">{Number(f.stock) ? "Low stock — shows in the dashboard" : "Shows as sold out"}</small>}
              <Err k="stock" />
            </div>
          </section>

          <section className="panel">
            <h2 className="pform__h">Organisation</h2>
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
          </section>
        </aside>
      </div>
    </form>
  );
}
