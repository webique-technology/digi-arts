import Link from "next/link";
import JsonLd from "./JsonLd";
import { SITE } from "@/lib/utils";

// items: [{ label, href }]; the last item is the current page and is not linked
export default function Breadcrumbs({ items, className = "" }) {
  const list = items.filter((i) => i && i.label);
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: list.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.label,
      ...(item.href && i < list.length - 1 ? { item: `${SITE}${item.href}` } : {}),
    })),
  };

  return (
    <>
      <JsonLd data={ld} />
      <nav className={`crumbs ${className}`} aria-label="Breadcrumb">
        <ol>
          {list.map((item, i) => {
            const last = i === list.length - 1;
            return (
              <li key={`${item.label}-${i}`}>
                {last || !item.href ? (
                  <span aria-current={last ? "page" : undefined}>{item.label}</span>
                ) : (
                  <Link href={item.href}>{item.label}</Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
