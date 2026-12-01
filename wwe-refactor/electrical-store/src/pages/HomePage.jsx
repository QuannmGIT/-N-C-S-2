import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import Tabs from "../components/Tabs.jsx";
import ProductCard from "../components/ProductCard.jsx";
import Reveal from "../lib/Reveal.jsx";
import { usePageStylesheets } from "../lib/usePageStyles.js";
import { useApi } from "../lib/useApi.js";
import { useToast } from "../lib/toast.jsx";
import { addToCart } from "../lib/cart.js";
import { vnd } from "../lib/format.js";
import { useTranslation } from "../lib/i18n.jsx";
import { rankProductsByQuery, scoreProductMatch } from "../lib/fuzzySearch.js";
import { withImageWidth } from "../lib/imageOptimize.js";

const BRANDS = [
  "Arduino Official",
  "Raspberry Pi Foundation",
  "Espressif Systems",
  "Texas Instruments",
  "STMicroelectronics",
  "Adafruit",
];

export default function HomePage() {
  const ready = usePageStylesheets(["/styles/variant/style.css"]);
  const { t } = useTranslation();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchWrapRef = useRef(null);
  const toast = useToast();
  const navigate = useNavigate();

  const cats = useApi("/api/categories");
  const products = useApi("/api/products", { limit: 48 });

  useEffect(() => {
    document.title = "VoltCore - Electronic Components";
  }, []);

  // Đóng dropdown gợi ý khi click ra ngoài thanh search
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (!ready) return null;

  const categoryList = cats.data ?? [];
  const tabList = [
    { key: "all", label: t("common.all") },
    ...categoryList.map((c) => ({ key: c.key, label: c.name })),
  ];

  const allItems = products.data?.items ?? [];
  const categoryFiltered =
    filter === "all" ? allItems : allItems.filter((p) => p.category === filter);

  // Tìm kiếm gần đúng trực tiếp trên danh sách sản phẩm trang Home: khớp tên đúng nhất lên đầu, gần đúng ở sau
  const trimmedSearch = search.trim();
  const list = trimmedSearch
    ? rankProductsByQuery(categoryFiltered, trimmedSearch)
    : categoryFiltered.slice(0, 16);

  // Gợi ý nhanh trên thanh search Navbar (toàn bộ kho linh kiện)
  const quickMatches = trimmedSearch
    ? rankProductsByQuery(allItems, trimmedSearch)
        .slice(0, 6)
        .map((item, idx) => ({
          item,
          isBest: idx === 0 || scoreProductMatch(item, trimmedSearch) >= 650,
        }))
    : [];

  const goSearch = (value) => {
    const q = value.trim();
    setSearchOpen(false);
    if (q) navigate(`/shop?q=${encodeURIComponent(q)}`);
  };

  const handleAdd = (product, btn) => {
    addToCart(product);
    toast(`Added: ${product.name}`);
    btn?.classList.remove("pulse");
    void btn?.offsetWidth;
    btn?.classList.add("pulse");
  };

  const dropUi = {
    bg: "var(--elevated-bg)",
    border: "1px solid var(--border-strong)",
    shadow: "var(--shadow-card-hover)",
    rowHover: "var(--accent-soft)",
    divider: "var(--border2)",
    text: "var(--text)",
    muted: "var(--text-muted)",
    accent: "var(--accent)",
    bestBg: "var(--accent-soft)",
    bestColor: "var(--accent)",
    approxBg: "var(--tag-bg)",
    approxColor: "var(--text-muted)",
    thumbBg: "var(--input-bg)",
  };

  return (
    <>
      <Navbar
        logo="icon"
        links={[
          { label: "Products", to: "/shop" },
          { label: "Categories", to: "#categories-section" },
          { label: "Blog", to: "/blog" },
          { label: "Contact", to: "/contact" },
        ]}
        right={
          <div ref={searchWrapRef} style={{ position: "relative" }}>
            <input
              className="search-bar"
              type="text"
              placeholder={t("nav.searchPlaceholder")}
              value={search}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") goSearch(search);
                if (e.key === "Escape") setSearchOpen(false);
              }}
            />

            {/* DROPDOWN TÌM KIẾM GẦN ĐÚNG TRỰC TIẾP */}
            {searchOpen && trimmedSearch && (
              <div
                style={{
                  position: "absolute",
                  top: "calc(100% + 8px)",
                  right: 0,
                  width: "min(380px, 90vw)",
                  background: dropUi.bg,
                  border: dropUi.border,
                  borderRadius: "12px",
                  boxShadow: dropUi.shadow,
                  zIndex: 2000,
                  overflow: "hidden",
                  fontFamily: "'JetBrains Mono', monospace",
                }}
              >
                {quickMatches.length > 0 ? (
                  <>
                    <div style={{ maxHeight: "340px", overflowY: "auto" }}>
                      {quickMatches.map(({ item, isBest }) => (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => goSearch(item.name)}
                          style={{
                            width: "100%",
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            padding: "10px 14px",
                            background: "transparent",
                            border: "none",
                            borderBottom: `1px solid ${dropUi.divider}`,
                            cursor: "pointer",
                            textAlign: "left",
                            color: dropUi.text,
                            fontFamily: "inherit",
                            transition: "background 0.15s",
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.background = dropUi.rowHover;
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.background = "transparent";
                          }}
                        >
                          <div
                            style={{
                              width: "42px",
                              height: "42px",
                              borderRadius: "8px",
                              background: dropUi.thumbBg,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                              padding: "4px",
                            }}
                          >
                            <img
                              src={withImageWidth(item.img, 120)}
                              alt=""
                              width="36"
                              height="36"
                              loading="lazy"
                              decoding="async"
                              style={{ width: "100%", height: "100%", objectFit: "contain" }}
                            />
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                marginBottom: "2px",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "0.78rem",
                                  fontWeight: 700,
                                  color: dropUi.text,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {item.name}
                              </span>
                            </div>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                                fontSize: "0.7rem",
                              }}
                            >
                              <span style={{ color: dropUi.accent, fontWeight: 700 }}>
                                {vnd(item.price)}
                              </span>
                              <span
                                style={{
                                  padding: "1px 6px",
                                  borderRadius: "4px",
                                  fontSize: "0.64rem",
                                  fontWeight: 700,
                                  background: isBest ? dropUi.bestBg : dropUi.approxBg,
                                  color: isBest ? dropUi.bestColor : dropUi.approxColor,
                                }}
                              >
                                {isBest ? t("shop.bestMatch") : t("shop.approxMatch")}
                              </span>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => goSearch(trimmedSearch)}
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        background: dropUi.rowHover,
                        border: "none",
                        color: dropUi.accent,
                        fontFamily: "inherit",
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        textAlign: "center",
                      }}
                    >
                      {t("shop.viewAllResults", { q: trimmedSearch })}
                    </button>
                  </>
                ) : (
                  <div
                    style={{
                      padding: "16px 14px",
                      fontSize: "0.78rem",
                      color: dropUi.muted,
                      textAlign: "center",
                    }}
                  >
                    {t("shop.noProducts")}
                  </div>
                )}
              </div>
            )}
          </div>
        }
      />

      <main>
      <section className="hero">
        <div className="hero-left">
          <div className="hero-badge">
            <span className="badge-dot"></span> {t("home.badge")}
          </div>
          <h1>
            {t("home.title1")}
            <br />
            <span className="line-accent">{t("home.title2")}</span>
            <br />
            <span className="line-orange">{t("home.title3")}</span>
          </h1>
          <p className="hero-desc">{t("home.desc")}</p>
          <div className="hero-ctas">
            <button className="btn-primary" onClick={() => navigate("/shop")}>
              {t("home.shopNow")}
            </button>
          </div>
          <div className="hero-stats">
            <div className="stat">
              <span className="stat-num">15k+</span>
              <span className="stat-label">{t("home.productsCount")}</span>
            </div>
            <div className="stat">
              <span className="stat-num">200+</span>
              <span className="stat-label">{t("home.brandsCount")}</span>
            </div>
            <div className="stat">
              <span className="stat-num">24/7</span>
              <span className="stat-label">{t("home.support247")}</span>
            </div>
          </div>
        </div>

        <div className="hero-visual">
          <div className="circuit-board">
            <div className="float-chip">
              <div
                className="chip-icon"
                style={{
                  background: "rgba(0, 229, 255, 0.1)",
                  color: "var(--accent)",
                }}
              >
                <img src="/assets/products/Microcontrollers.png" alt="" width="36" height="36" fetchPriority="high" decoding="async" />
              </div>
              <span>STM32F405 ARM</span>
            </div>
            <div className="float-chip">
              <div
                className="chip-icon"
                style={{
                  background: "rgba(255, 107, 53, 0.1)",
                  color: "var(--accent2)",
                }}
              >
                <img src="/assets/products/LiPo 3.7V 5000mAh.png" alt="" width="36" height="36" decoding="async" />
              </div>
              <span>LiPo 3.7V 5000mAh</span>
            </div>
            <div className="float-chip">
              <div
                className="chip-icon"
                style={{
                  background: "rgba(124, 58, 237, 0.1)",
                  color: "var(--accent3)",
                }}
              >
                <img src="/assets/products/LoRa Mesh Module.png" alt="" width="36" height="36" decoding="async" />
              </div>
              <span>LoRa Mesh Module</span>
            </div>

            <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
              <circle
                cx="100"
                cy="100"
                r="80"
                fill="none"
                stroke="rgba(0,229,255,0.05)"
                strokeWidth="0.5"
              />
              <path
                d="M100 20 L100 180 M20 100 L180 100"
                stroke="rgba(0,229,255,0.05)"
                strokeWidth="0.5"
              />
              <rect
                x="60"
                y="60"
                width="80"
                height="80"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="1.5"
                rx="10"
                opacity="0.3"
              />
              <path
                d="M85 85 L115 115 M115 85 L85 115"
                stroke="var(--accent)"
                strokeWidth="2"
                opacity="0.5"
              />
            </svg>
          </div>
        </div>
      </section>

      <div className="marquee-section">
        <div className="marquee-track">
          {[...BRANDS, ...BRANDS].map((b, i) => (
            <div className="marquee-item" key={i}>
              <span className="marquee-dot">●</span>&nbsp;{b}
            </div>
          ))}
        </div>
      </div>

      <Reveal>
        <section id="categories-section" className="categories">
          <span className="section-label">{t("home.categoriesTitle")}</span>
          <h2 className="section-title">
            {t("common.all")} {t("nav.products")}
          </h2>
          <p className="section-sub">{t("home.categoriesDesc")}</p>

          <div className="cat-grid">
            {categoryList.map((c) => (
              <div
                className="cat-card"
                key={c.key}
                role="link"
                tabIndex={0}
                style={{ cursor: "pointer" }}
                onClick={() => navigate(`/shop?category=${c.key}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/shop?category=${c.key}`);
                  }
                }}
              >
                <div className="cat-icon">
                  <img src={c.img} alt={`${c.name} Icon`} loading="lazy" />
                </div>
                <h3 className="cat-name">{c.name}</h3>
                <p className="cat-count">
                  {c.productCount.toLocaleString("vi-VN")} {t("home.productsCount")}
                </p>
                <div className="cat-arrow">→</div>
              </div>
            ))}
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section id="product-section" className="products">
          <div className="filter-header">
            <div>
              <span className="section-label">{t("home.dealsTitle")}</span>
              <h2 className="section-title">{t("home.dealsDesc")}</h2>
            </div>
            <div className="product-count">
              {t("shop.showingProducts", { count: list.length })}
            </div>
          </div>

          <Tabs active={filter} onChange={setFilter} categories={tabList} />

          {products.error ? (
            <div
              style={{
                textAlign: "center",
                color: "var(--text-muted)",
                padding: "48px 0",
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
          ) : products.loading && list.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                color: "var(--text-muted)",
                padding: "48px 0",
              }}
            >
              {t("common.loading")}
            </div>
          ) : list.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                color: "var(--text-muted)",
                padding: "48px 0",
              }}
            >
              {t("shop.noProducts")}
            </div>
          ) : null}

          <div className="products-grid">
            {list.map((p) => (
              <ProductCard
                key={p.slug}
                product={p}
                onAdd={handleAdd}
                onToast={toast}
              />
            ))}
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="promo-section">
          <div className="promo-grid">
            <div className="promo-card main">
              <span className="promo-tag">Limited Offer</span>
              <h2 className="promo-title">
                Developer Kit
                <br />
                Bundle Pro 2024
              </h2>
              <p className="promo-sub">
                Includes STM32, Logic Analyzer, and over 30 essential sensors
                for your IoT projects.
              </p>
              <button className="btn-primary">Claim 25% Off</button>
              <div className="promo-emoji"></div>
            </div>
            <div className="promo-card side">
              <span className="promo-tag">New Collection</span>
              <h2 className="promo-title" style={{ fontSize: "1.6rem" }}>
                Precision Tools
              </h2>
              <p className="promo-sub">
                Digital microscopes and smart soldering irons.
              </p>
              <button className="btn-outline" style={{ padding: "10px 24px" }}>
                Explore
              </button>
              <div
                className="promo-emoji"
                style={{ fontSize: "4rem", bottom: "20px" }}
              ></div>
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section id="features-section" className="features">
          <div
            className="features-grid"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}
          >
            <div className="feature-card">
              <span className="feature-icon">
                <img src="/assets/icons/quality-assurance.svg" alt="" loading="lazy" />
              </span>
              <h4 className="feature-title">{t("features.qualityTitle")}</h4>
              <p className="feature-desc">{t("features.qualityDesc")}</p>
            </div>
            <div className="feature-card">
              <span className="feature-icon">
                <img src="/assets/icons/shipping.svg" alt="" loading="lazy" />
              </span>
              <h4 className="feature-title">{t("features.shippingTitle")}</h4>
              <p className="feature-desc">{t("features.shippingDesc")}</p>
            </div>
            <div className="feature-card">
              <span className="feature-icon">
                <img src="/assets/icons/tech-support.svg" alt="" loading="lazy" />
              </span>
              <h4 className="feature-title">{t("features.supportTitle")}</h4>
              <p className="feature-desc">{t("features.supportDesc")}</p>
            </div>
          </div>
        </section>
      </Reveal>
      </main>

      <Footer variant="store" />
    </>
  );
}
