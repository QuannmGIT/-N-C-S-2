import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import Tabs from "../components/Tabs.jsx";
import ProductCard from "../components/ProductCard.jsx";
import CartDrawer from "../components/CartDrawer.jsx";
import { usePageStylesheets } from "../lib/usePageStyles.js";
import { useApi } from "../lib/useApi.js";
import { useToast } from "../lib/toast.jsx";
import { useCart, addToCart } from "../lib/cart.js";
import { useTranslation } from "../lib/i18n.jsx";
import { rankProductsByQuery } from "../lib/fuzzySearch.js";

const SORTS = ["default", "price-asc", "price-desc", "name"];
const PAGE_SIZE = 12;

function paramsToUrl({ category, q, sort, page }) {
  const sp = new URLSearchParams();
  if (category && category !== "all") sp.set("category", category);
  if (q) sp.set("q", q);
  if (sort && sort !== "default") sp.set("sort", sort);
  if (page && page > 1) sp.set("page", String(page));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export default function ShopPage() {
  const ready = usePageStylesheets([
    "/styles/variant/style.css",
    "/styles/shop-page.css",
  ]);
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  const category = searchParams.get("category") ?? "all";
  const q = searchParams.get("q") ?? "";
  const sort = SORTS.includes(searchParams.get("sort"))
    ? searchParams.get("sort")
    : "default";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);

  const [query, setQuery] = useState(q);
  const [prevQ, setPrevQ] = useState(q);
  const [cartOpen, setCartOpen] = useState(() => searchParams.get("cart") === "open");
  const cart = useCart();
  const toast = useToast();

  // Tải toàn bộ danh mục sản phẩm để lọc & xếp hạng tìm kiếm gần đúng tức thì
  const products = useApi("/api/products", { limit: 48 });
  const cats = useApi("/api/categories");

  useEffect(() => {
    document.title = "VoltCore – Shop";
  }, []);

  if (q !== prevQ) {
    setPrevQ(q);
    setQuery(q);
  }

  const navigateTo = (next, opts = {}) => {
    setSearchParams(paramsToUrl(next), opts);
  };

  if (!ready) return null;

  const tabList = [
    { key: "all", label: t("common.all") },
    ...(cats.data ?? []).map((c) => ({ key: c.key, label: c.name })),
  ];

  // 1. Lọc theo danh mục
  const rawItems = products.data?.items ?? [];
  const categoryFiltered =
    category === "all"
      ? rawItems
      : rawItems.filter((p) => p.category === category);

  // 2. Tìm kiếm gần đúng: sản phẩm khớp tên đúng nhất ở đầu, gần đúng ở sau
  const trimmedQ = query.trim();
  let processed = trimmedQ
    ? rankProductsByQuery(categoryFiltered, trimmedQ)
    : [...categoryFiltered];

  // 3. Nếu người dùng chủ động chọn kiểu sắp xếp khác mặc định thì áp dụng
  if (sort === "price-asc") {
    processed = [...processed].sort((a, b) => a.price - b.price);
  } else if (sort === "price-desc") {
    processed = [...processed].sort((a, b) => b.price - a.price);
  } else if (sort === "name") {
    processed = [...processed].sort((a, b) => a.name.localeCompare(b.name));
  }

  // 4. Phân trang
  const total = processed.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(page, pages);
  const items = processed.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleAdd = (product, btn) => {
    addToCart(product);
    toast(`Added: ${product.name}`);
    btn?.classList.remove("pulse");
    void btn?.offsetWidth;
    btn?.classList.add("pulse");
  };

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  const goPage = (n) => {
    if (n < 1 || n > pages || n === safePage) return;
    navigateTo({ category, q: query, sort, page: n });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <Navbar
        logo="icon"
        logoHref="/"
        links={[
          { label: "Home", to: "/" },
          { label: "Shop", to: "/shop", active: true },
          { label: "Blog", to: "/blog" },
          { label: "Contact", to: "/contact" },
        ]}
        right={
          <button className="cart-btn" onClick={() => setCartOpen(true)}>
            <img src="/assets/icons/cart.svg" alt="" className="cart-icon" />{" "}
            {t("nav.cart")} <span className="cart-badge">{cartCount}</span>
          </button>
        }
      />

      <main>
      {/* SHOP HERO */}
      <div className="shop-hero">
        <span className="section-label">{t("shop.storeLabel")}</span>
        <h1>
          {t("shop.title1")} <span>{t("shop.title2")}</span>
        </h1>
        <p>{t("shop.desc")}</p>
      </div>

      {/* MAIN SHOP BODY */}
      <div className="shop-body">
        <Tabs
          active={category}
          categories={tabList}
          onChange={(key) =>
            navigateTo({ category: key, q: query, sort: "default", page: 1 })
          }
        />

        {/* TOOLBAR */}
        <div className="shop-toolbar">
          <div style={{ position: "relative", display: "inline-flex", alignItems: "center", maxWidth: "100%" }}>
            <input
              className="shop-search"
              type="text"
              placeholder={t("shop.searchPlaceholder")}
              value={query}
              style={{ paddingRight: query ? "34px" : "18px" }}
              onChange={(e) => {
                setQuery(e.target.value);
                navigateTo(
                  { category, q: e.target.value, sort: "default", page: 1 },
                  { replace: true }
                );
              }}
            />
            {query && (
              <button
                type="button"
                aria-label={t("common.close")}
                onClick={() => {
                  setQuery("");
                  navigateTo({ category, q: "", sort, page: 1 }, { replace: true });
                }}
                style={{
                  position: "absolute",
                  right: "10px",
                  background: "transparent",
                  border: "none",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  fontSize: "0.85rem",
                  padding: "4px",
                  lineHeight: 1,
                }}
              >
                ✕
              </button>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <select
              className="sort-select"
              value={sort}
              onChange={(e) =>
                navigateTo({ category, q: query, sort: e.target.value, page: 1 })
              }
            >
              <option value="default">{t("shop.sortFeatured")}</option>
              <option value="price-asc">{t("shop.sortPriceAsc")}</option>
              <option value="price-desc">{t("shop.sortPriceDesc")}</option>
              <option value="name">{t("shop.sortName")}</option>
            </select>
            <div className="shop-count">
              {t("shop.showingProducts", { count: total })}
            </div>
          </div>
        </div>

        {products.error ? (
          <div
            style={{
              gridColumn: "1/-1",
              textAlign: "center",
              color: "var(--text-muted)",
              padding: "60px 0",
            }}
          >
            {products.error}{" "}
            <button
              className="btn-outline"
              style={{ padding: "8px 20px" }}
              onClick={products.retry}
            >
              {t("common.retry")}
            </button>
          </div>
        ) : (
          /* GRID */
          <div className="shop-products-grid">
            {items.length ? (
              items.map((p) => (
                <ProductCard
                  key={p.slug}
                  product={p}
                  onAdd={handleAdd}
                  onToast={toast}
                />
              ))
            ) : products.loading ? (
              <div
                style={{
                  gridColumn: "1/-1",
                  textAlign: "center",
                  color: "var(--text-muted)",
                  padding: "60px 0",
                  fontSize: "0.95rem",
                }}
              >
                {t("common.loading")}
              </div>
            ) : (
              <div
                style={{
                  gridColumn: "1/-1",
                  textAlign: "center",
                  color: "var(--text-muted)",
                  padding: "60px 0",
                  fontSize: "0.95rem",
                }}
              >
                {t("shop.noProducts")}
              </div>
            )}
          </div>
        )}

        {/* PAGINATION */}
        {pages > 1 ? (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 8,
              padding: "28px 0 8px",
            }}
          >
            <button
              onClick={() => goPage(safePage - 1)}
              disabled={safePage <= 1}
              style={{
                padding: "9px 16px",
                borderRadius: 10,
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--text)",
                cursor: safePage <= 1 ? "not-allowed" : "pointer",
                opacity: safePage <= 1 ? 0.4 : 1,
                fontFamily: "'JetBrains Mono',monospace",
                fontSize: "0.85rem",
              }}
            >
              ← Prev
            </button>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                onClick={() => goPage(n)}
                style={{
                  width: 38,
                  padding: "9px 0",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background:
                    n === safePage ? "var(--accent)" : "transparent",
                  color:
                    n === safePage ? "var(--accent-contrast)" : "var(--text)",
                  fontWeight: n === safePage ? 800 : 500,
                  cursor: "pointer",
                  fontFamily: "'JetBrains Mono',monospace",
                  fontSize: "0.85rem",
                }}
              >
                {n}
              </button>
            ))}
            <button
              onClick={() => goPage(safePage + 1)}
              disabled={safePage >= pages}
              style={{
                padding: "9px 16px",
                borderRadius: 10,
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--text)",
                cursor: safePage >= pages ? "not-allowed" : "pointer",
                opacity: safePage >= pages ? 0.4 : 1,
                fontFamily: "'JetBrains Mono',monospace",
                fontSize: "0.85rem",
              }}
            >
              Next →
            </button>
          </div>
        ) : null}
      </div>
      </main>

      <Footer />

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
