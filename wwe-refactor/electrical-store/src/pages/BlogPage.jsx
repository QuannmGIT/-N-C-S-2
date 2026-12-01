import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import Reveal from "../lib/Reveal.jsx";
import { usePageStylesheets } from "../lib/usePageStyles.js";
import { useApi } from "../lib/useApi.js";
import { dateLabel, readsLabel } from "../lib/format.js";
import { useTranslation, useLanguage } from "../lib/i18n.jsx";
import { useDevice } from "../lib/device.jsx";
import { useToast } from "../lib/toast.jsx";
import { normalizeSearchText, rankArticlesByQuery } from "../lib/fuzzySearch.js";
import { withImageWidth } from "../lib/imageOptimize.js";

const TOPICS = ["Arduino", "ESP32", "Raspberry Pi", "IoT", "Embedded C++"];
const TOPICS_EXTRA = [
  "MicroPython",
  "PCB Design",
  "Robotics",
  "AI & ML",
  "Power Electronics",
  "Sensors",
];

const avatar = "/assets/icons/userlogo.svg";
const PAGE_SIZE = 10;

const CATEGORY_MAP = {
  All: "blog.categories.all",
  Tutorials: "blog.categories.tutorials",
  Reviews: "blog.categories.reviews",
  Technical: "blog.categories.technical",
  "Tips & Tricks": "blog.categories.tips",
  "AI & IoT": "blog.categories.aiIot",
  Projects: "blog.categories.projects",
};

const CATEGORY_STYLE = {
  Tutorials: { color: "var(--accent)" },
  Reviews: null,
  Technical: { color: "var(--accent2)" },
  "AI & IoT": { color: "var(--accent3)" },
  "Tips & Tricks": { color: "var(--accent2)" },
  Projects: { color: "var(--orange)" },
};

function BlogThumb({ item, className = "post-thumb", emojiSize = "2.5rem" }) {
  const { t } = useTranslation();
  const [failedKey, setFailedKey] = useState(null);
  const [loadedKey, setLoadedKey] = useState(null);

  const imgIdentity = `${item?.slug || ""}|${item?.img || ""}`;
  const failed = failedKey === imgIdentity;
  const loaded = loadedKey === imgIdentity;
  const hasImage = Boolean(item?.img) && !failed;
  const isFeatured = className === "featured-img";
  const targetWidth = isFeatured ? 880 : className === "post-h-thumb" ? 280 : 480;
  const optimizedSrc = item?.img ? withImageWidth(item.img, targetWidth) : "";
  const catText =
    item?.category && CATEGORY_MAP[item.category]
      ? t(CATEGORY_MAP[item.category])
      : item?.catLabel || item?.category;

  return (
    <div
      className={className}
      style={{
        background: item?.gradient ?? "var(--code-bg)",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {item?.img ? (
        <img
          src={optimizedSrc}
          alt={item.title || ""}
          loading={isFeatured ? "eager" : "lazy"}
          fetchPriority={isFeatured ? "high" : undefined}
          decoding="async"
          onLoad={() => setLoadedKey(imgIdentity)}
          onError={(e) => {
            if (e.target && e.target.naturalWidth === 0) {
              setFailedKey(imgIdentity);
            }
          }}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: hasImage ? "block" : "none",
            opacity: loaded ? 1 : 0.01,
            transition: "opacity 0.22s ease-out",
            zIndex: 1,
          }}
        />
      ) : null}

      {!hasImage ? (
        <span style={{ fontSize: emojiSize, userSelect: "none", zIndex: 1 }}>
          {item?.emoji || "🚀"}
        </span>
      ) : null}

      {catText && className === "post-thumb" ? (
        <span
          className="post-cat"
          style={{
            ...(CATEGORY_STYLE[item.category] ?? {}),
            zIndex: 2,
          }}
        >
          {catText}
        </span>
      ) : null}

      {catText && className === "featured-img" ? (
        <div className="featured-tag" style={{ zIndex: 2 }}>
          {catText}
        </div>
      ) : null}
    </div>
  );
}

export default function BlogPage() {
  const ready = usePageStylesheets([
    "/styles/variant/blog.css",
    "/styles/blog-page.css",
  ]);
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const { isMobile } = useDevice();
  const [searchParams, setSearchParams] = useSearchParams();
  const filterBarRef = useRef(null);

  const urlQ = searchParams.get("q") ?? "";

  const [activeCat, setActiveCat] = useState("All");
  const [query, setQuery] = useState(urlQ);
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ);
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [topics, setTopics] = useState(new Set());
  const [nlEmail, setNlEmail] = useState("");
  const [nlDone, setNlDone] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  // Đồng bộ ô tìm kiếm khi URL ?q=... thay đổi (ví dụ nhảy từ nút "About Device")
  if (urlQ !== prevUrlQ) {
    setPrevUrlQ(urlQ);
    setQuery(urlQ);
    setPage(1);
  }

  useEffect(() => {
    document.title = "Blog – VoltCore Electronics Components";
  }, []);

  // Tự động cuộn mượt tới thanh tìm kiếm & kết quả khi chuyển sang từ nút "About Device"
  useEffect(() => {
    if (!ready || !urlQ.trim()) return undefined;
    const timer = setTimeout(() => {
      filterBarRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return () => clearTimeout(timer);
  }, [ready, urlQ]);

  // Tải danh sách bài viết để tìm kiếm gần đúng & xếp hạng theo độ khớp
  const articles = useApi("/api/articles", { limit: 100 });
  const popular = useApi("/api/articles", { sort: "popular", limit: 3 });
  const topAuthors = useApi("/api/articles/authors", { limit: 3 });

  const updateSearchQuery = (nextVal) => {
    setQuery(nextVal);
    setPage(1);
    const sp = new URLSearchParams(searchParams);
    if (nextVal.trim()) {
      sp.set("q", nextVal);
    } else {
      sp.delete("q");
    }
    setSearchParams(sp, { replace: true });
  };

  const trimmedQuery = query.trim();
  const filtering = activeCat !== "All" || trimmedQuery !== "" || topics.size > 0;

  if (!ready) return null;

  const rawItems = articles.data?.items ?? [];

  // Danh sách top 3 tác giả thực tế: ưu tiên từ /api/articles/authors, tự tính từ rawItems nếu server chưa restart
  const topAuthorList = (() => {
    const fromApi = topAuthors.data?.items;
    if (Array.isArray(fromApi) && fromApi.length > 0) {
      return fromApi.slice(0, 3);
    }
    const map = new Map();
    for (const art of rawItems) {
      const name = String(art.author || "").trim();
      if (!name) continue;
      const prev = map.get(name) || {
        name,
        count: 0,
        totalReads: 0,
        avatar: avatar,
      };
      prev.count += 1;
      prev.totalReads += Number(art.reads || 0);
      if (art.avatar && art.avatar !== avatar && prev.avatar === avatar) {
        prev.avatar = art.avatar;
      }
      map.set(name, prev);
    }
    return [...map.values()]
      .sort(
        (a, b) =>
          b.count - a.count ||
          b.totalReads - a.totalReads ||
          a.name.localeCompare(b.name)
      )
      .slice(0, 3);
  })();

  // 1. Lọc theo chuyên mục
  let processed =
    activeCat === "All"
      ? [...rawItems]
      : rawItems.filter((a) => a.category === activeCat);

  // 2. Lọc theo chủ đề (Topics sidebar) nếu có chọn
  if (topics.size > 0) {
    const selectedTopics = Array.from(topics).map((tp) => normalizeSearchText(tp));
    processed = processed.filter((a) => {
      const hay = normalizeSearchText(
        `${a.title || ""} ${(a.tags || []).join(" ")} ${a.category || ""} ${a.excerpt || ""}`
      );
      return selectedTopics.some((tp) => hay.includes(tp));
    });
  }

  // 3. Tìm kiếm gần đúng: bài viết khớp tên đúng nhất lên đầu, gần đúng ở sau
  if (trimmedQuery) {
    processed = rankArticlesByQuery(processed, trimmedQuery);
    if (sort === "oldest") {
      processed = [...processed].reverse();
    } else if (sort === "popular") {
      processed = [...processed].sort((a, b) => (b.reads || 0) - (a.reads || 0));
    } else if (sort === "shortest") {
      processed = [...processed].sort((a, b) => (a.minutes || 5) - (b.minutes || 5));
    }
  } else {
    if (sort === "oldest") {
      processed = [...processed].reverse();
    } else if (sort === "popular") {
      processed = [...processed].sort((a, b) => (b.reads || 0) - (a.reads || 0));
    } else if (sort === "shortest") {
      processed = [...processed].sort((a, b) => (a.minutes || 5) - (b.minutes || 5));
    }
  }

  const total = processed.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(page, pages);
  const items = processed.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const itemsPage = !filtering && safePage === 1;
  const featured = itemsPage ? items.find((a) => a.featured) ?? null : null;
  const rest = featured ? items.filter((a) => a !== featured) : items;
  const grid = itemsPage ? rest.slice(0, 6) : items.slice(0, 6);
  const horizontals = itemsPage ? rest.slice(6) : items.slice(6);

  const goPost = (slug) => navigate(`/blog/${slug}`);

  const changeFilter = (fn) => {
    fn();
    setPage(1);
  };

  const toggleTopic = (topicItem) => {
    setTopics((prev) => {
      const next = new Set(prev);
      if (next.has(topicItem)) next.delete(topicItem);
      else next.add(topicItem);
      return next;
    });
    setPage(1);
  };

  return (
    <>
      <Navbar
        logo="mark"
        links={[
          { label: "Home", to: "/" },
          { label: "Products", to: "/shop" },
          { label: "Blog", to: "/blog", active: true },
          { label: "Contact", to: "/contact" },
        ]}
      />

      <header className="blog-hero">
        <div className="hero-label">{t("blog.heroLabel")}</div>
        <h1>
          {t("blog.heroTitle1")} <em>{t("blog.heroTitle2")}</em>
        </h1>
        <p>{t("blog.heroDesc")}</p>
        <div className="hero-stats-row">
          <div>
            <div className="hero-stat-num">86</div>
            <div className="hero-stat-label">{t("blog.articles")}</div>
          </div>
          <div>
            <div className="hero-stat-num">12</div>
            <div className="hero-stat-label">{t("blog.authors")}</div>
          </div>
          <div>
            <div className="hero-stat-num">140K</div>
            <div className="hero-stat-label">{t("blog.readsMonth")}</div>
          </div>
          <div>
            <div className="hero-stat-num">4.9★</div>
            <div className="hero-stat-label">{t("blog.rating")}</div>
          </div>
        </div>

        <div style={{ marginTop: 28, display: "flex", justifyContent: "flex-start", gap: 12 }}>
          <Link
            to="/blog/create"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "var(--accent)",
              color: "var(--accent-contrast)",
              padding: "10px 24px",
              borderRadius: "8px",
              fontFamily: "'JetBrains Mono', monospace",
              fontWeight: 700,
              fontSize: "0.85rem",
              textDecoration: "none",
              boxShadow: "var(--accent-shadow)",
            }}
          >
            {t("blog.writeArticleBtn")}
          </Link>
        </div>
      </header>

      <main>
      {/* FILTER BAR */}
      <div className="filter-bar" ref={filterBarRef} style={{ scrollMarginTop: "72px" }}>
        <div className="filter-cats">
          {[
            "All",
            "Tutorials",
            "Reviews",
            "Technical",
            "Tips & Tricks",
            "AI & IoT",
            "Projects",
          ].map((c) => (
            <button
              key={c}
              className={`filter-pill${activeCat === c ? " active" : ""}`}
              data-cat={c}
              onClick={() => changeFilter(() => setActiveCat(c))}
            >
              {CATEGORY_MAP[c] ? t(CATEGORY_MAP[c]) : c}
            </button>
          ))}
        </div>
        <div className="search-wrap" style={{ position: "relative" }}>
          <span className="icon">
            <img src="/assets/icons/search.svg" alt="" />
          </span>
          <input
            type="text"
            placeholder={t("blog.searchArticles")}
            autoComplete="off"
            value={query}
            style={{ paddingRight: query ? "30px" : undefined }}
            onChange={(e) => updateSearchQuery(e.target.value)}
          />
          {query ? (
            <button
              type="button"
              aria-label={t("blog.clearSearch")}
              onClick={() => updateSearchQuery("")}
              style={{
                position: "absolute",
                right: "10px",
                top: "50%",
                transform: "translateY(-50%)",
                background: "transparent",
                border: "none",
                color: "var(--ink3)",
                cursor: "pointer",
                fontSize: "0.85rem",
                padding: "2px 4px",
                lineHeight: 1,
              }}
            >
              ✕
            </button>
          ) : null}
        </div>
      </div>

      {/* MAIN */}
      <div className="blog-main">
        <div className="content-area">
          {/* Thanh hiển thị trạng thái khi đang tìm bài viết gần đúng theo tên sản phẩm */}
          {trimmedQuery ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "10px",
                padding: "12px 16px",
                marginBottom: "18px",
                borderRadius: "10px",
                background: "var(--accent-soft)",
                border: "1px solid var(--accent-border)",
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: "0.82rem",
                color: "var(--ink)",
              }}
            >
              <span>🔍 {t("blog.searchingDevice", { q: trimmedQuery })}</span>
              <button
                type="button"
                onClick={() => updateSearchQuery("")}
                style={{
                  background: "var(--card-solid)",
                  border: "1px solid var(--border)",
                  color: "var(--ink)",
                  borderRadius: "6px",
                  padding: "4px 12px",
                  fontFamily: "inherit",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ✕ {t("blog.clearSearch")}
              </button>
            </div>
          ) : null}

          {articles.error ? (
            <div className="no-results show">
              {articles.error}{" "}
              <button
                className="filter-pill"
                style={{ marginLeft: 8 }}
                onClick={articles.retry}
              >
                {t("common.retry")}
              </button>
            </div>
          ) : !articles.data && articles.loading ? (
            <Reveal threshold={0.06}>
              <div className="result-count">{t("common.loading")}</div>
            </Reveal>
          ) : null}

          {/* Featured */}
          {featured ? (
            <Reveal threshold={0.06} className="featured-section">
              <div
                className="featured-post"
                role="link"
                tabIndex={0}
                data-cat={featured.category}
                onClick={() => goPost(featured.slug)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    goPost(featured.slug);
                  }
                }}
              >
                <BlogThumb item={featured} className="featured-img" emojiSize="4rem" />
                <div className="featured-body">
                  <div className="featured-meta">
                    <span>
                      <img
                        className="icon-img"
                        src={featured.avatar ?? avatar}
                        alt=""
                      />{" "}
                      {featured.author}
                    </span>
                    <span>·</span>
                    <span>
                      <img
                        className="icon-img"
                        src="/assets/icons/dates.svg"
                        alt=""
                      />{" "}
                      {dateLabel(featured.published, lang)}
                    </span>
                    <span>·</span>
                    <span>
                      ⏱ {featured.minutes} {t("common.minRead")}
                    </span>
                  </div>
                  <h2>{featured.title}</h2>
                  <p>{featured.excerpt}</p>
                  <span className="read-btn">{t("blog.readArticle")}</span>
                </div>
              </div>
            </Reveal>
          ) : null}

          {/* Latest Posts */}
          <Reveal threshold={0.06}>
            <div className="sort-row">
              <div className="sec-label" style={{ marginBottom: 0 }}>
                {t("blog.latestPosts")}
              </div>
              <select
                className="sort-select"
                value={sort}
                onChange={(e) => changeFilter(() => setSort(e.target.value))}
              >
                <option value="newest">{t("blog.sortNewest")}</option>
                <option value="oldest">{t("blog.sortOldest")}</option>
                <option value="popular">{t("blog.sortPopular")}</option>
                <option value="shortest">{t("blog.sortShortest")}</option>
              </select>
            </div>
          </Reveal>

          <Reveal threshold={0.06}>
            <span className="result-count">
              {filtering ? t("blog.showingArticles", { count: total }) : ""}
            </span>
          </Reveal>

          <Reveal threshold={0.06}>
            <div className="posts-grid">
              {grid.map((p) => (
                <div
                  className="post-card"
                  key={p.slug}
                  role="link"
                  tabIndex={0}
                  onClick={() => goPost(p.slug)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      goPost(p.slug);
                    }
                  }}
                >
                  <BlogThumb item={p} className="post-thumb" emojiSize="2.5rem" />
                  <div className="post-body">
                    <div className="post-meta">
                      <span>{dateLabel(p.published, lang)}</span>
                      <span>·</span>
                      <span>
                        {p.minutes} {t("common.minRead")}
                      </span>
                    </div>
                    <h3>{p.title}</h3>
                    <p>{p.excerpt}</p>
                    <div className="post-footer">
                      <div className="author-chip">
                        <div className="avatar">
                          <img className="icon-img" src={avatar} alt="" />
                        </div>
                        {p.author}
                      </div>
                      <span className="post-link">{t("blog.read")} →</span>
                    </div>
                  </div>
                </div>
              ))}
              {grid.length === 0 && !articles.loading && !articles.error ? (
                <div className="no-results show">{t("blog.noArticles")}</div>
              ) : null}
            </div>
          </Reveal>

          {/* More Articles */}
          {itemsPage && horizontals.length > 0 ? (
            <Reveal threshold={0.06}>
              <div className="sec-label">{t("blog.moreArticles")}</div>
            </Reveal>
          ) : null}

          {horizontals.map((h) => (
            <Reveal key={h.slug} threshold={0.06}>
              <div
                className="post-horizontal"
                role="link"
                tabIndex={0}
                onClick={() => goPost(h.slug)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    goPost(h.slug);
                  }
                }}
              >
                <BlogThumb item={h} className="post-h-thumb" emojiSize="2rem" />
                <div>
                  <div
                    className="post-h-cat"
                    style={CATEGORY_STYLE[h.category] ?? undefined}
                  >
                    {CATEGORY_MAP[h.category]
                      ? t(CATEGORY_MAP[h.category])
                      : h.catLabel || h.category}
                  </div>
                  <h3>{h.title}</h3>
                  <div className="post-meta">
                    <span>
                      <img
                        className="icon-img"
                        src={h.avatar ?? avatar}
                        alt=""
                      />{" "}
                      {h.author}
                    </span>
                    <span>·</span>
                    <span>{dateLabel(h.published, lang)}</span>
                    <span>·</span>
                    <span>
                      {h.minutes} {t("common.minRead")}
                    </span>
                  </div>
                </div>
              </div>
            </Reveal>
          ))}

          <Reveal threshold={0.06}>
            <div className="pagination">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  className={`page-btn${safePage === n ? " active" : ""}`}
                  onClick={() => {
                    setPage(n);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  {n}
                </button>
              ))}
              {pages > 2 && safePage < pages ? (
                <button
                  className="page-btn"
                  onClick={() => {
                    setPage(safePage + 1);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  →
                </button>
              ) : null}
            </div>
          </Reveal>
        </div>

        {/* SIDEBAR (Ẩn trên giao diện Điện thoại) */}
        {!isMobile && (
          <aside className="sidebar">
            <div className="sidebar-card nl-card">
              <div className="sidebar-head">
                <img src="/assets/icons/Newsletter.svg" alt="" />{" "}
                {t("blog.newsletterCardTitle")}
              </div>
              <p>
                {t("blog.newsletterCardDesc")}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = nlEmail.trim();
                  if (!trimmed || !trimmed.includes("@")) return;
                  setNlDone(true);
                  setNlEmail("");
                  toast?.(
                    lang === "vi"
                      ? "Đã đăng ký nhận bản tin VoltCore!"
                      : "Subscribed to VoltCore Newsletter!"
                  );
                  setTimeout(() => setNlDone(false), 3000);
                }}
              >
                <input
                  className="nl-input"
                  type="email"
                  required
                  value={nlEmail}
                  onChange={(e) => setNlEmail(e.target.value)}
                  placeholder="your@email.com"
                />
                <button
                  type="submit"
                  className="nl-btn"
                  style={
                    nlDone
                      ? { background: "var(--status-ok)", color: "var(--on-solid)" }
                      : undefined
                  }
                >
                  {nlDone
                    ? lang === "vi"
                      ? "✓ Đã đăng ký!"
                      : "✓ Subscribed!"
                    : t("blog.subscribeFree")}
                </button>
              </form>
            </div>

            <div className="sidebar-card">
              <div className="sidebar-head">
                <img src="/assets/icons/topics.svg" alt="" /> {t("blog.topics")}
              </div>
              <div className="topics-wrap">
                {TOPICS.map((topicItem) => (
                  <span
                    key={topicItem}
                    role="button"
                    tabIndex={0}
                    aria-pressed={topics.has(topicItem)}
                    className={`topic${topics.has(topicItem) ? " active" : ""}`}
                    data-topic={topicItem}
                    onClick={() => toggleTopic(topicItem)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleTopic(topicItem);
                      }
                    }}
                  >
                    {topicItem}
                  </span>
                ))}
                {TOPICS_EXTRA.map((topicItem) => (
                  <span
                    key={topicItem}
                    role="button"
                    tabIndex={expanded ? 0 : -1}
                    aria-pressed={topics.has(topicItem)}
                    className={`topic extra${expanded ? " visible" : ""}${
                      topics.has(topicItem) ? " active" : ""
                    }`}
                    data-topic={topicItem}
                    onClick={() => toggleTopic(topicItem)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleTopic(topicItem);
                      }
                    }}
                  >
                    {topicItem}
                  </span>
                ))}
              </div>
              <button
                className="show-more-topics"
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? t("blog.showLessTopics") : t("blog.showMoreTopics")}
              </button>
            </div>

            <div className="sidebar-card">
              <div className="sidebar-head">
                <img src="/assets/icons/popular.svg" alt="" />{" "}
                {t("blog.popularPosts")}
              </div>
              {(popular.data?.items ?? []).map((p, i) => (
                <div
                  className="popular-item"
                  key={p.slug}
                  role="link"
                  tabIndex={0}
                  onClick={() => goPost(p.slug)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      goPost(p.slug);
                    }
                  }}
                >
                  <div className="pop-num">{String(i + 1).padStart(2, "0")}</div>
                  <div>
                    <div className="pop-title">{p.title}</div>
                    <div className="pop-meta">
                      {readsLabel(p.reads)} {t("common.reads")}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="sidebar-card">
              <div className="sidebar-head">
                <img src="/assets/icons/author.svg" alt="" /> {t("blog.authors")}
              </div>
              {topAuthorList.length > 0 ? (
                topAuthorList.map((a) => {
                  const hasCustomAvatar = a.avatar && a.avatar !== avatar;
                  return (
                    <div className="author-row" key={a.name}>
                      <div className="author-ava">
                        <img
                          className={hasCustomAvatar ? "" : "icon-img"}
                          src={a.avatar || avatar}
                          alt={a.name}
                          loading="lazy"
                          decoding="async"
                          style={
                            hasCustomAvatar
                              ? { width: "100%", height: "100%", objectFit: "cover" }
                              : undefined
                          }
                          onError={(e) => {
                            e.currentTarget.src = avatar;
                          }}
                        />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="author-name">{a.name}</div>
                        <div className="author-role">
                          {readsLabel(a.totalReads || 0)} {t("common.reads")}
                        </div>
                      </div>
                      <div className="author-count">
                        {a.count} {t("blog.posts")}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div style={{ fontSize: "0.8rem", color: "var(--ink3)" }}>
                  {articles.loading && topAuthors.loading ? t("common.loading") : t("blog.noArticles")}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
      </main>

      <Footer variant="paper" contactLine="Da Nang · hakidabest@gmail.com" />
    </>
  );
}
