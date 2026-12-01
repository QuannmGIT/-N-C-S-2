import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { usePageStylesheets } from "../lib/usePageStyles.js";
import { useApi } from "../lib/useApi.js";
import { dateLabel, readsLabel } from "../lib/format.js";
import { useTranslation, useLanguage } from "../lib/i18n.jsx";
import { useToast } from "../lib/toast.jsx";
import { sanitizeRichHtml } from "../lib/sanitizeHtml.js";
import { withImageWidth } from "../lib/imageOptimize.js";
import "../styles/blog-post-extras.css";

const avatar = "/assets/icons/userlogo.svg";

const CATEGORY_MAP = {
  Tutorials: "blog.categories.tutorials",
  Reviews: "blog.categories.reviews",
  Technical: "blog.categories.technical",
  "Tips & Tricks": "blog.categories.tips",
  "AI & IoT": "blog.categories.aiIot",
  Projects: "blog.categories.projects",
};

// Shown when the API returns 404 (unknown slug) or the fetch fails — the
// honest version of the old POSTS.__default__ fallback.
const NOT_FOUND = {
  title: "Article Not Found",
  category: "Blog",
  catColor: null,
  author: "VoltCore Team",
  avatar,
  published: null,
  minutes: 0,
  reads: 0,
  img: null,
  emoji: "🛸",
  gradient: "var(--code-bg)",
  tags: [],
  toc: [],
  content:
    '<p>The article you are looking for does not exist or has been moved. Check the <a href="/blog">blog index</a> for the latest guides.</p>',
};

function RelThumb({ item }) {
  const [failedKey, setFailedKey] = useState(null);
  const imgIdentity = `${item?.slug || ""}|${item?.img || ""}`;
  const failed = failedKey === imgIdentity;
  const hasImage = Boolean(item?.img) && !failed;

  return (
    <div
      className="rel-thumb"
      style={{
        background: item?.gradient ?? "var(--code-bg)",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {item?.img ? (
        <img
          src={withImageWidth(item.img, 200)}
          alt={item.title || ""}
          width="72"
          height="72"
          loading="lazy"
          decoding="async"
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
            zIndex: 1,
          }}
        />
      ) : null}

      {!hasImage ? (
        <span style={{ fontSize: "1.5rem", userSelect: "none", zIndex: 1 }}>{item?.emoji || "🚀"}</span>
      ) : null}
    </div>
  );
}

function PostHeroImg({ post }) {
  const [failedKey, setFailedKey] = useState(null);
  const imgIdentity = `${post?.slug || ""}|${post?.img || ""}`;
  const failed = failedKey === imgIdentity;
  const hasImage = Boolean(post?.img) && !failed;

  return (
    <div
      className="post-hero-img"
      style={{
        background: post?.gradient ?? "var(--code-bg)",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 40,
      }}
    >
      {post?.img ? (
        <img
          src={withImageWidth(post.img, 1080)}
          alt={post.title || ""}
          loading="eager"
          fetchPriority="high"
          decoding="async"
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
            zIndex: 1,
          }}
        />
      ) : null}

      {!hasImage ? (
        <span style={{ fontSize: "6rem", userSelect: "none", zIndex: 1 }}>{post?.emoji || "🔌"}</span>
      ) : null}
    </div>
  );
}

/**
 * Related Posts sidebar — fetches the most popular articles in the same
 * category, excluding the current one. Its own useApi call must live inside
 * a component so hooks stay valid while the parent re-renders per slug.
 */
function RelatedPosts({ category, exclude }) {
  const { t } = useTranslation();
  const related = useApi("/api/articles", {
    category: category || undefined,
    sort: "popular",
    limit: 4,
  });
  const list = (related.data?.items ?? [])
    .filter((a) => a.slug !== exclude)
    .slice(0, 3);
  if (list.length === 0) {
    return related.loading ? null : (
      <p style={{ fontSize: "0.8rem", color: "var(--ink3)" }}>
        {t('post.noRelatedPosts')}
      </p>
    );
  }
  return list.map((rp) => (
    <Link
      className="related-item"
      key={rp.slug}
      to={`/blog/${rp.slug}`}
      style={{ textDecoration: "none", color: "inherit" }}
    >
      <RelThumb item={rp} />
      <div>
        <h4>{rp.title}</h4>
        <span>
          {rp.minutes} {t('common.minRead')} · {CATEGORY_MAP[rp.category] ? t(CATEGORY_MAP[rp.category]) : rp.category}
        </span>
      </div>
    </Link>
  ));
}

export default function PostPage() {
  const ready = usePageStylesheets(["/styles/post-page.css"]);
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const toast = useToast();
  const { slug } = useParams();
  const article = useApi(`/api/articles/${slug}`);
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [nlEmail, setNlEmail] = useState("");
  const [nlDone, setNlDone] = useState(false);
  const navigate = useNavigate();

  // (all hooks run before this early return — rules of hooks)
  useEffect(() => {
    const title = article.data?.title;
    if (title) document.title = title + " – VoltCore Blog";
  }, [article.data?.title]);

  // reading progress bar (ported from post.html's scroll listener)
  useEffect(() => {
    const onScroll = () => {
      const art = document.getElementById("articleArea");
      if (!art) return;
      const total = art.offsetHeight;
      const read = Math.max(0, -art.getBoundingClientRect().top);
      setProgress(Math.min(100, (read / total) * 100));
    };
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, [slug]);

  if (!ready) return null;

  const post = article.data ?? (article.error ? NOT_FOUND : null);
  const loading = !post && article.loading;

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <>
      <div className="progress-bar" style={{ width: progress + "%" }} />

      <Navbar
        logo="mark"
        links={[
          { label: "Home", to: "/" },
          { label: "Products", to: "/shop" },
          { label: "Blog", to: "/blog", active: true },
          { label: "Contact", to: "/contact" },
        ]}
      />

      {loading ? (
        <div
          style={{
            maxWidth: 840,
            margin: "60px auto",
            fontFamily: "'JetBrains Mono',monospace",
            color: "var(--ink3)",
          }}
        >
          {t('common.loading')}
        </div>
      ) : (
        <>
          <div className="breadcrumb">
            <Link to="/">{t('nav.home')}</Link>
            <span>›</span>
            <Link to="/blog">{t('nav.blog')}</Link>
            <span>›</span>
            <span>{CATEGORY_MAP[post.category] ? t(CATEGORY_MAP[post.category]) : (post.catLabel ?? post.category)}</span>
          </div>

          <main className="page-wrap">
            {/* ARTICLE */}
            <article id="articleArea">
              <Link to="/blog" className="back-btn">
                {t('post.backToBlog')}
              </Link>

              <div
                className="post-tag"
                style={{ color: post.catColor ?? undefined }}
              >
                {CATEGORY_MAP[post.category] ? t(CATEGORY_MAP[post.category]) : (post.catLabel ?? post.category)}
              </div>

              <h1>{post.title}</h1>

              <div className="post-meta-row">
                <div className="meta-author">
                  <div className="meta-avatar">
                    <img src={post.avatar ?? avatar} alt="" loading="lazy" />
                  </div>
                  <span>{post.author}</span>
                </div>
                <span>{dateLabel(post.published, lang)}</span>
                <span>·</span>
                <span>{post.minutes} {t('common.minRead')}</span>
                <span>·</span>
                <span>{readsLabel(post.reads)} {t('common.reads')}</span>
              </div>

              <PostHeroImg post={post} />

              <div
                className="post-content"
                dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(post.content) }}
              />

              <div className="post-tags">
                {post.tags.map((tTag) => (
                  <span
                    className="post-tag-chip"
                    key={tTag}
                    onClick={() => navigate("/blog")}
                  >
                    {tTag}
                  </span>
                ))}
              </div>

              <div className="share-row">
                <span className="share-label">{t('post.share')}</span>
                <button
                  type="button"
                  className="share-btn"
                  title={t('post.copyLink')}
                  aria-label={t('post.copyLink')}
                  onClick={copyLink}
                  style={{ cursor: "pointer" }}
                >
                  {copied ? "✅" : "🔗"}
                </button>
                <a
                  className="share-btn"
                  title="Twitter/X"
                  href="#"
                  target="_blank"
                  rel="noreferrer"
                >
                  𝕏
                </a>
                <a
                  className="share-btn"
                  title="Facebook"
                  href="#"
                  target="_blank"
                  rel="noreferrer"
                >
                  f
                </a>
              </div>
            </article>

            {/* SIDEBAR */}
            <aside className="sidebar">
              <div className="sidebar-card">
                <div className="sidebar-head">📋 {t('post.contents')}</div>
                <ul className="toc-list">
                  {post.toc.length === 0 ? (
                    <li>
                      <span
                        style={{ color: "var(--ink3)", fontSize: "0.8rem" }}
                      >
                        {t('post.noSections')}
                      </span>
                    </li>
                  ) : (
                    post.toc.map((item, i) => (
                      <li key={i}>
                        <a href={`#s${i}`}>
                          <span className="toc-num">0{i + 1}</span>
                          {item}
                        </a>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div className="sidebar-card">
                <div className="sidebar-head">📖 {t('post.relatedPosts')}</div>
                <RelatedPosts category={post.category} exclude={slug} />
              </div>

              <div className="sidebar-card nl-card">
                <div className="sidebar-head">
                  <img src="/assets/icons/Newsletter.svg" alt="" />{" "}
                  {t("blog.newsletterCardTitle")}
                </div>
                <p
                  style={{
                    fontSize: "0.82rem",
                    color: "var(--callout-muted)",
                    lineHeight: 1.65,
                    marginBottom: 16,
                  }}
                >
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
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      background: "var(--callout-input-bg)",
                      border: "1px solid var(--callout-input-border)",
                      borderRadius: 10,
                      padding: "10px 12px",
                      color: "var(--callout-text)",
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: "0.82rem",
                      marginBottom: 10,
                    }}
                  />
                  <button
                    type="submit"
                    className="nl-btn"
                    style={{
                      width: "100%",
                      background: nlDone ? "var(--status-ok)" : "var(--accent)",
                      color: nlDone ? "var(--on-solid)" : "var(--accent-contrast)",
                      border: "none",
                      borderRadius: 10,
                      padding: "11px 12px",
                      fontFamily: "'JetBrains Mono', monospace",
                      fontWeight: 700,
                      fontSize: "0.82rem",
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                  >
                    {nlDone
                      ? lang === "vi"
                        ? "✓ Đã đăng ký!"
                        : "✓ Subscribed!"
                      : t("blog.subscribeFree")}
                  </button>
                </form>
              </div>
            </aside>
          </main>
        </>
      )}

      <Footer variant="paper" contactLine="Da Nang · support@VoltCore.vn" />
    </>
  );
}
