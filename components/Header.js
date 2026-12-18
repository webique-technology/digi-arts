"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { useRouter } from "next/navigation";
import Logo from "./Logo";
import { useCart } from "./CartProvider";
import {
  SearchIcon,
  UserIcon,
  BagIcon,
  ChevronDown,
  CloseIcon,
  MenuIcon,
} from "./Icons";
import { TEST_IDS } from "./testIds";

const categoryHref = (slug) => `/products?category=${encodeURIComponent(slug)}`;

// Builds the Products menu from the category tree, honouring each category's "show in menu" switch
function productMenu(categories) {
  return (categories || [])
    .filter((c) => c.show_in_menu !== false)
    .map((c) => {
      const children = (c.children || [])
        .filter((s) => s.show_in_menu !== false)
        .map((s) => ({ label: s.name, href: categoryHref(s.slug) }));
      return { label: c.name, href: categoryHref(c.slug), children: children.length ? children : undefined };
    });
}

export default function Header({ categories }) {
  const router = useRouter();
  const { count, setOpen } = useCart();
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState("");
  const [openSub, setOpenSub] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const pathname = usePathname();
  const navRef = useRef(null);

  useEffect(() => setOpenSub(null), [pathname]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || !navRef.current?.contains(document.activeElement)) return;
      setDismissed(true);
      if (!openSub) return;
      setOpenSub(null);
      navRef.current?.querySelector(`[data-sub-toggle="${openSub}"]`)?.focus();
    };
    const onClick = (e) => { if (!navRef.current?.contains(e.target)) setOpenSub(null); };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onClick);
    };
  }, [openSub]);
  const { isLoggedIn, openLogin } = useAuth();

  const products = productMenu(categories);
  const NAV = [
    { label: "Home", href: "/" },
    { label: "Products", href: "/products", children: products.length ? products : undefined },
    { label: "Best Sellers", href: "/products?bestseller=1" },
    { label: "Blogs", href: "/blog" },
    { label: "Bulk Order", href: "/bulk-order" },
    { label: "Contact", href: "/contact" },
  ];

  useEffect(() => {
    if (!mobile) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setMobile(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobile]);

  const submit = (e) => {
    e.preventDefault();
    router.push(
      q.trim() ? `/products?q=${encodeURIComponent(q.trim())}` : "/products",
    );
    setSearch(false);
  };

  const handleUserClick = (e) => {
    e.preventDefault();
    if (isLoggedIn) {
      // Logged in -> go to account dashboard
      router.push("/account");
    } else {
      // Logged out -> open login modal immediately
      openLogin();
    }
  };

  return (
    <header className="header">
      <div className="container header__inner">
        <button
          className="header__burger"
          aria-label="Open menu"
          aria-expanded={mobile}
          onClick={() => setMobile(true)}
          data-testid={TEST_IDS.headerMobileMenu}
        >
          <MenuIcon />
        </button>
        <Link
          href="/"
          className="header__logo"
          aria-label="Digi Art’s Store home"
        >
          <Logo />
        </Link>

        <nav className="header__nav" aria-label="Main" ref={navRef}>
          <ul className="nav">
            {NAV.map((n) => {
              const subId = `nav-sub-${n.label.toLowerCase().replace(/\s+/g, "-")}`;
              const isOpen = openSub === n.label;
              return (
                <li
                  key={n.label}
                  className={n.children ? `has-sub${isOpen ? " is-open" : ""}${dismissed ? " is-dismissed" : ""}` : undefined}
                  onMouseLeave={n.children ? () => setDismissed(false) : undefined}
                  onBlur={n.children ? (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpenSub(null); } : undefined}
                >
                  <Link
                    href={n.href}
                    aria-current={pathname === n.href ? "page" : undefined}
                    data-testid={TEST_IDS.headerNavigation("desktop", n.href)}
                  >
                    {n.label}
                  </Link>
                  {n.children && (
                    <button
                      type="button"
                      className="nav__toggle"
                      data-sub-toggle={n.label}
                      aria-expanded={isOpen}
                      aria-controls={subId}
                      aria-label={`${n.label} categories`}
                      onClick={() => { setDismissed(false); setOpenSub(isOpen ? null : n.label); }}
                    >
                      <ChevronDown />
                    </button>
                  )}

                  {n.children && (
                    <div
                      className="nav__sub"
                      id={subId}
                      onClick={(e) => {
                        if (!e.target.closest("a")) return;
                        setOpenSub(null);
                        setDismissed(true);
                      }}
                    >
                      <ul className="nav__grid">
                        {n.children.filter((c) => c.children).map((c) => (
                          <li key={c.href} className="nav__group">
                            <Link
                              href={c.href}
                              data-testid={TEST_IDS.headerNavigation("desktop", c.href)}
                              className="nav-link-main"
                            >
                              {c.label}
                            </Link>
                            <ul aria-label={c.label}>
                              {c.children.map((sub) => (
                                <li key={sub.href}>
                                  <Link href={sub.href} data-testid={TEST_IDS.headerNavigation("desktop", sub.href)}>
                                    {sub.label}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </li>
                        ))}
                        {n.children.some((c) => !c.children) && (
                          <li className="nav__group">
                            <ul aria-label={`More ${n.label.toLowerCase()}`}>
                              {n.children.filter((c) => !c.children).map((c) => (
                                <li key={c.href}>
                                  <Link
                                    href={c.href}
                                    data-testid={TEST_IDS.headerNavigation("desktop", c.href)}
                                    className="nav-link-main"
                                  >
                                    {c.label}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </li>
                        )}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="header__icons">
          <button
            aria-label="Search"
            aria-expanded={search}
            onClick={() => setSearch(!search)}
            data-testid={TEST_IDS.headerSearchToggle}
            className=" bg-white"
          >
            <SearchIcon />
          </button>
          <Link
            href="/account"
            prefetch={false}
            onClick={handleUserClick}
            aria-label="User account"
            data-testid={TEST_IDS.headerAdminLogin}
            className=" bg-white d-none d-md-flex"
          >
            <UserIcon />
          </Link>
          <button
            aria-label={`Open cart${count > 0 ? `, ${count} items` : ""}`}
            onClick={() => setOpen(true)}
            data-testid={TEST_IDS.headerCart}
            className=" bg-white d-none d-md-flex"
          >
            <BagIcon />
            {count > 0 && <span className="header__count">{count}</span>}
          </button>
        </div>
      </div>

      {search && (
        <form className="header__search" onSubmit={submit} role="search">
          <div className="container d-flex gap-1">
            <input
              autoFocus
              type="search"
              placeholder="Search products…"
              aria-label="Search products"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-100"
            />
            <button
              type="submit"
              className="flex-shrink-0 py-1 px-2"
              aria-label="Submit search"
            >
              <SearchIcon />
            </button>
          </div>
        </form>
      )}

      <div className={`mnav ${mobile ? "is-open" : ""}`} aria-hidden={!mobile}>
        <button
          className="mnav__backdrop"
          type="button"
          onClick={() => setMobile(false)}
          aria-label="Close menu"
          tabIndex={mobile ? 0 : -1}
        />
        <nav className="mnav__panel" aria-label="Mobile">
          <button
            className="mnav__close"
            type="button"
            aria-label="Close menu"
            onClick={() => setMobile(false)}
            tabIndex={mobile ? 0 : -1}
            data-testid={TEST_IDS.headerMobileMenuClose}
          >
            <CloseIcon />
          </button>
          {NAV.map((n) =>
            n.children ? (
              <details key={n.label}>
                <summary tabIndex={mobile ? 0 : -1}>
                  {n.label}
                  <ChevronDown />
                </summary>
                <ul>
                  {[{ label: `All ${n.label}`, href: n.href }, ...n.children].map((c) => (
                    <li key={c.href}>
                      {c.children ? (
                        <details className="mnav__group">
                          <summary tabIndex={mobile ? 0 : -1}>
                            {c.label}
                            <ChevronDown />
                          </summary>
                          <ul>
                            {[{ label: `All ${c.label}`, href: c.href }, ...c.children].map((sub) => (
                              <li key={sub.href}>
                                <Link
                                  href={sub.href}
                                  onClick={() => setMobile(false)}
                                  tabIndex={mobile ? 0 : -1}
                                  data-testid={TEST_IDS.headerNavigation("mobile", sub.href)}
                                >
                                  {sub.label}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <Link
                          href={c.href}
                          onClick={() => setMobile(false)}
                          tabIndex={mobile ? 0 : -1}
                          data-testid={TEST_IDS.headerNavigation("mobile", c.href)}
                        >
                          {c.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <Link
                key={n.label}
                href={n.href}
                className="mnav__link"
                onClick={() => setMobile(false)}
                tabIndex={mobile ? 0 : -1}
                data-testid={TEST_IDS.headerNavigation("mobile", n.href)}
              >
                {n.label}
              </Link>
            ),
          )}
        </nav>
      </div>
    </header>
  );
}
