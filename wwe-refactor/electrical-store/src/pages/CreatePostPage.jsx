import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../lib/auth.jsx";
import { api } from "../lib/api.js";
import { usePageStylesheets } from "../lib/usePageStyles.js";
import { useTranslation } from "../lib/i18n.jsx";
import { useTheme } from "../lib/theme.jsx";
import ArticleContentBuilder from "../components/ArticleContentBuilder.jsx";
import { compressImageFile } from "../lib/imageOptimize.js";

const MONO = "'JetBrains Mono', monospace";

const CATEGORY_KEYS = [
  { key: "Tutorials", translationKey: "tutorials" },
  { key: "Technical", translationKey: "technical" },
  { key: "AI & IoT", translationKey: "aiIot" },
  { key: "Projects", translationKey: "projects" },
  { key: "Reviews", translationKey: "reviews" },
  { key: "Tips & Tricks", translationKey: "tips" },
];

const SUGGESTED_TAGS = [
  "ESP32", "Arduino", "IoT", "C++", "MicroPython", "Raspberry Pi", "Robotics",
  "MQTT", "FreeRTOS", "BLE", "WiFi", "Sensors", "PCB Design", "KiCad",
];

function readInitialDraft() {
  try {
    const raw = localStorage.getItem("voltcore_post_draft");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export default function CreatePostPage() {
  const ready = usePageStylesheets([
    "/styles/variant/blog.css",
    "/styles/blog-page.css",
  ]);

  const { t, lang } = useTranslation();
  const { user, ready: authReady } = useAuth();
  const { isDark } = useTheme();

  // Bảng màu đồng bộ qua CSS Custom Properties của hệ thống Theme
  const ui = {
    cardBg: "var(--card-solid)",
    inputBg: "var(--input-bg)",
    subtleBg: "var(--subtle-bg)",
    outlineBg: "var(--elevated-bg)",
    text: "var(--text)",
    textSub: "var(--text-sub)",
    textMuted: "var(--text-muted)",
    border: "var(--border)",
    borderStrong: "var(--border-strong)",
    dashedBorder: "var(--border-dashed)",
    cardShadow: "var(--shadow-card)",
    accent: "var(--accent)",
    accentText: "var(--accent-contrast)",
    accentSoftBg: "var(--accent-soft)",
    accentShadow: "var(--accent-shadow)",
    solidBtnBg: "var(--solid-btn-bg)",
    solidBtnText: "var(--solid-btn-text)",
    dangerBg: "var(--status-err-bg)",
    dangerBorder: "var(--status-err-border)",
    dangerText: "var(--status-err)",
    successBg: "var(--status-ok-bg)",
    successBorder: "var(--status-ok-border)",
    successText: "var(--status-ok)",
  };

  const categories = CATEGORY_KEYS.map((cat) => ({
    key: cat.key,
    label: t(`createPost.categories.${cat.translationKey}`),
  }));

  // Tab: "write" (Soạn bài) | "my-posts" (Bài viết của tôi)
  const [activeTab, setActiveTab] = useState("write");

  // Khởi tạo trực tiếp từ bản nháp đã lưu (nếu có)
  const [initialDraft] = useState(() => readInitialDraft());

  // Form Fields
  const [title, setTitle] = useState(() => initialDraft?.title || "");
  const [category, setCategory] = useState(() => initialDraft?.category || "Tutorials");
  const [authorName, setAuthorName] = useState("");
  const [minutes, setMinutes] = useState(() => initialDraft?.minutes || 5);
  const [excerpt, setExcerpt] = useState(() => initialDraft?.excerpt || "");
  const [img, setImg] = useState(() => initialDraft?.img || "");
  const [tags, setTags] = useState(() => initialDraft?.tags || "");
  const [contentHtml, setContentHtml] = useState(
    () =>
      initialDraft?.contentHtml ||
      `<h2 id="s0">${t("createPost.initialHeading")}</h2>\n<p>${t("createPost.initialParagraph")}</p>`
  );

  // Editing state
  const [editingId, setEditingId] = useState(null);

  // States
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [draftSavedTime, setDraftSavedTime] = useState(() => initialDraft?.savedAt || null);

  // My posts list
  const [myPosts, setMyPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);

  const effectiveAuthorName = authorName || user?.username || "";

  useEffect(() => {
    document.title = editingId ? t("createPost.pageTitleEdit") : t("createPost.pageTitleNew");
  }, [editingId, lang, t]);

  const fetchMyPosts = useCallback(async () => {
    try {
      setLoadingPosts(true);
      const res = await api("/api/user/articles");
      if (res.ok && Array.isArray(res.data)) {
        setMyPosts(res.data);
      }
    } catch {
      setErrMsg(t("createPost.errLoadPosts"));
    } finally {
      setLoadingPosts(false);
    }
  }, [t]);

  // Tải danh sách bài viết của người dùng
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        await Promise.resolve();
        if (cancelled) return;
        setLoadingPosts(true);
        const res = await api("/api/user/articles");
        if (!cancelled && res.ok && Array.isArray(res.data)) {
          setMyPosts(res.data);
        }
      } catch {
        if (!cancelled) setErrMsg(t("createPost.errLoadPosts"));
      } finally {
        if (!cancelled) setLoadingPosts(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, user, t]);

  // Lưu bản nháp vào localStorage
  const handleSaveDraft = () => {
    const timeLocale = lang === "vi" ? "vi-VN" : "en-US";
    const savedTime = new Date().toLocaleTimeString(timeLocale, { hour: "2-digit", minute: "2-digit" });
    const draft = {
      title,
      category,
      minutes,
      excerpt,
      img,
      tags,
      contentHtml,
      savedAt: savedTime,
    };
    localStorage.setItem("voltcore_post_draft", JSON.stringify(draft));
    setDraftSavedTime(savedTime);
    setErrMsg("");
    setSuccessMsg(t("createPost.successDraftSaved", { time: savedTime }));
    setTimeout(() => setSuccessMsg(""), 3000);
  };

  // Xóa bản nháp và reset form
  const handleResetForm = () => {
    if (window.confirm(t("createPost.resetConfirm"))) {
      setTitle("");
      setCategory("Tutorials");
      setMinutes(5);
      setExcerpt("");
      setImg("");
      setTags("");
      setContentHtml(`<h2 id="s0">${t("createPost.initialHeading")}</h2>\n<p>${t("createPost.initialParagraph")}</p>`);
      setEditingId(null);
      localStorage.removeItem("voltcore_post_draft");
      setDraftSavedTime(null);
      setErrMsg("");
      setSuccessMsg("");
    }
  };

  // Xử lý upload ảnh bìa từ máy tính (tự động nén sang WebP trước khi lưu nháp & gửi lên DB)
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrMsg(t("createPost.errImageInvalid"));
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setErrMsg(t("createPost.errImageSize"));
      return;
    }

    try {
      const optimized = await compressImageFile(file, {
        maxWidth: 1120,
        maxHeight: 720,
        quality: 0.82,
      });
      setImg(optimized.dataUrl);
      setErrMsg("");
    } catch {
      setErrMsg(t("createPost.errImageInvalid"));
    }
  };

  // Bật / tắt nhanh tag gợi ý
  const activeTagList = tags
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const handleToggleTag = (tagText) => {
    if (activeTagList.includes(tagText)) {
      const next = activeTagList.filter((item) => item !== tagText);
      setTags(next.join(", "));
    } else {
      setTags(activeTagList.length > 0 ? `${activeTagList.join(", ")}, ${tagText}` : tagText);
    }
  };

  // Nạp bài viết để chỉnh sửa
  const handleStartEdit = (post) => {
    setEditingId(post._id);
    setTitle(post.title || "");
    setCategory(post.category || "Tutorials");
    setAuthorName(post.authorName || user?.username || "");
    setMinutes(post.minutes || 5);
    setExcerpt(post.excerpt || "");
    setImg(post.img || "");
    setTags(Array.isArray(post.tags) ? post.tags.join(", ") : post.tags || "");
    setContentHtml(post.contentHtml || post.content || "");
    setErrMsg("");
    setSuccessMsg("");
    setActiveTab("write");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Hủy chỉnh sửa bài viết
  const handleCancelEdit = () => {
    setEditingId(null);
    setTitle("");
    setCategory("Tutorials");
    setMinutes(5);
    setExcerpt("");
    setImg("");
    setTags("");
    setContentHtml(`<h2 id="s0">${t("createPost.initialHeading")}</h2>\n<p>${t("createPost.initialParagraph")}</p>`);
    setErrMsg("");
    setSuccessMsg("");
  };

  // Xóa / ẩn bài viết
  const handleDeletePost = async (id, postTitle) => {
    if (!window.confirm(t("createPost.deleteConfirm", { title: postTitle }))) return;
    try {
      const res = await api(`/api/user/articles/${id}`, { method: "DELETE" });
      if (res.ok) {
        setSuccessMsg(t("createPost.deleteSuccess", { title: postTitle }));
        fetchMyPosts();
        setTimeout(() => setSuccessMsg(""), 3500);
      } else {
        setErrMsg(res.data?.error || t("createPost.errDeletePost"));
      }
    } catch {
      setErrMsg(t("createPost.errDeleteNetwork"));
    }
  };

  // Submit bài viết
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrMsg("");
    setSuccessMsg("");

    if (!title.trim()) {
      setErrMsg(t("createPost.errTitleRequired"));
      return;
    }
    if (!contentHtml.trim()) {
      setErrMsg(t("createPost.errContentRequired"));
      return;
    }

    try {
      setSubmitting(true);

      const payload = {
        title: title.trim(),
        category,
        authorName: effectiveAuthorName.trim() || t("createPost.defaultAuthor"),
        minutes: Number(minutes) > 0 ? Number(minutes) : 5,
        excerpt: excerpt.trim(),
        contentHtml,
        img: img.trim() || null,
        tags: tags
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      };

      let res;
      if (editingId) {
        res = await api(`/api/user/articles/${editingId}`, {
          method: "PUT",
          body: payload,
        });
      } else {
        res = await api("/api/articles", {
          method: "POST",
          body: payload,
        });
      }

      if (!res.ok) {
        setErrMsg(res.data?.error || t("createPost.errSubmitFail"));
        return;
      }

      if (!editingId) {
        localStorage.removeItem("voltcore_post_draft");
        setDraftSavedTime(null);
      }

      const wasEditing = Boolean(editingId);
      setEditingId(null);
      setTitle("");
      setCategory("Tutorials");
      setMinutes(5);
      setExcerpt("");
      setImg("");
      setTags("");
      setContentHtml(`<h2 id="s0">${t("createPost.initialHeading")}</h2>\n<p>${t("createPost.initialParagraph")}</p>`);

      setSuccessMsg(wasEditing ? t("createPost.successUpdated") : t("createPost.successCreated"));
      await fetchMyPosts();
      setActiveTab("my-posts");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setErrMsg(err?.message || t("createPost.errServer"));
    } finally {
      setSubmitting(false);
    }
  };

  if (!ready) return null;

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

      <main style={{ maxWidth: "1160px", margin: "0 auto", padding: "120px 5% 80px" }}>
        {/* NẾU CHƯA ĐĂNG NHẬP: HIỆN THẺ YÊU CẦU ĐĂNG NHẬP */}
        {authReady && !user ? (
          <div
            style={{
              background: ui.cardBg,
              border: `1px solid ${ui.border}`,
              borderRadius: "18px",
              padding: "48px 36px",
              textAlign: "center",
              maxWidth: "600px",
              margin: "40px auto",
              boxShadow: ui.cardShadow,
            }}
          >
            <div style={{ fontSize: "3.5rem", marginBottom: "16px" }}>✍️</div>
            <h2
              style={{
                fontFamily: MONO,
                fontSize: "1.6rem",
                fontWeight: 800,
                color: ui.text,
                marginBottom: "12px",
              }}
            >
              {t("createPost.loginPromptTitle")}
            </h2>
            <p
              style={{
                color: ui.textSub,
                fontSize: "0.95rem",
                lineHeight: "1.7",
                marginBottom: "28px",
              }}
            >
              {t("createPost.loginPromptDesc")}
            </p>

            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
              <Link
                to="/login"
                state={{ next: "/blog/create" }}
                style={{
                  background: ui.accent,
                  color: ui.accentText,
                  padding: "12px 28px",
                  borderRadius: "8px",
                  fontFamily: MONO,
                  fontWeight: 700,
                  fontSize: "0.9rem",
                  textDecoration: "none",
                  boxShadow: ui.accentShadow,
                  transition: "all 0.2s",
                }}
              >
                {t("createPost.loginPromptBtn")}
              </Link>
              <Link
                to="/signup"
                style={{
                  background: ui.subtleBg,
                  color: ui.text,
                  padding: "12px 24px",
                  borderRadius: "8px",
                  fontFamily: MONO,
                  fontWeight: 700,
                  fontSize: "0.9rem",
                  textDecoration: "none",
                  border: `1px solid ${ui.borderStrong}`,
                }}
              >
                {t("createPost.signupPromptBtn")}
              </Link>
            </div>
          </div>
        ) : (
          /* ĐÃ ĐĂNG NHẬP: GIAO DIỆN SOẠN BÀI & QUẢN LÝ BÀI VIẾT */
          <div>
            {/* TIÊU ĐỀ TRANG VÀ TAB CHUYỂN ĐỔI */}
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "16px",
                marginBottom: "28px",
                borderBottom: `1px solid ${ui.border}`,
                paddingBottom: "18px",
              }}
            >
              <div>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: ui.accent,
                    marginBottom: "8px",
                  }}
                >
                  <span style={{ width: 14, height: 2, background: ui.accent }}></span>
                  {t("createPost.portalBadge")}
                </div>
                <h1
                  style={{
                    fontFamily: MONO,
                    fontSize: "clamp(1.6rem, 3vw, 2.2rem)",
                    fontWeight: 800,
                    color: ui.text,
                    lineHeight: 1.2,
                    margin: 0,
                  }}
                >
                  {editingId ? t("createPost.headingEdit") : t("createPost.headingNew")}
                </h1>
              </div>

              {/* TABS: Soạn bài & Bài viết của tôi */}
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => setActiveTab("write")}
                  style={{
                    background: activeTab === "write" ? ui.solidBtnBg : ui.subtleBg,
                    color: activeTab === "write" ? ui.solidBtnText : ui.text,
                    border: `1px solid ${activeTab === "write" ? ui.solidBtnBg : ui.borderStrong}`,
                    borderRadius: "8px",
                    padding: "8px 18px",
                    fontFamily: MONO,
                    fontWeight: 700,
                    fontSize: "0.82rem",
                    cursor: "pointer",
                    transition: "all 0.15s",
                  }}
                >
                  ✍️ {editingId ? t("createPost.tabWriteEdit") : t("createPost.tabWriteNew")}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("my-posts")}
                  style={{
                    background: activeTab === "my-posts" ? ui.solidBtnBg : ui.subtleBg,
                    color: activeTab === "my-posts" ? ui.solidBtnText : ui.text,
                    border: `1px solid ${activeTab === "my-posts" ? ui.solidBtnBg : ui.borderStrong}`,
                    borderRadius: "8px",
                    padding: "8px 18px",
                    fontFamily: MONO,
                    fontWeight: 700,
                    fontSize: "0.82rem",
                    cursor: "pointer",
                    transition: "all 0.15s",
                  }}
                >
                  {t("createPost.tabMyPosts")} {myPosts.length > 0 ? `(${myPosts.length})` : ""}
                </button>
              </div>
            </div>

            {/* THÔNG BÁO LỖI HOẶC THÀNH CÔNG */}
            {errMsg && (
              <div
                style={{
                  background: ui.dangerBg,
                  border: `1px solid ${ui.dangerBorder}`,
                  borderRadius: "8px",
                  padding: "12px 16px",
                  color: ui.dangerText,
                  fontFamily: MONO,
                  fontSize: "0.85rem",
                  marginBottom: "20px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <span>⚠️</span>
                <span>{errMsg}</span>
              </div>
            )}

            {successMsg && (
              <div
                style={{
                  background: ui.successBg,
                  border: `1px solid ${ui.successBorder}`,
                  borderRadius: "8px",
                  padding: "12px 16px",
                  color: ui.successText,
                  fontFamily: MONO,
                  fontSize: "0.85rem",
                  marginBottom: "20px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <span>✅</span>
                <span>{successMsg}</span>
              </div>
            )}

            {/* 1. TAB SOẠN BÀI VIẾT (WRITE TAB) */}
            {activeTab === "write" && (
              <form onSubmit={handleSubmit} noValidate>
                {/* THANH THÔNG TIN TÁC GIẢ & BẢN NHÁP */}
                <div
                  style={{
                    background: ui.cardBg,
                    border: `1px solid ${ui.border}`,
                    borderRadius: "12px",
                    padding: "16px 20px",
                    marginBottom: "24px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "12px",
                    boxShadow: ui.cardShadow,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: "50%",
                        background: ui.subtleBg,
                        border: `1px solid ${ui.borderStrong}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "18px",
                        overflow: "hidden",
                      }}
                    >
                      <img
                        src="/assets/icons/userlogo.svg"
                        alt=""
                        style={{
                          width: 22,
                          height: 22,
                          filter: isDark ? "invert(1) brightness(1.1)" : "none",
                        }}
                      />
                    </div>
                    <div>
                      <div style={{ fontSize: "0.78rem", color: ui.textMuted }}>
                        {t("createPost.authorLabel")}
                      </div>
                      <div style={{ fontWeight: 700, fontFamily: MONO, color: ui.text, fontSize: "0.9rem" }}>
                        {effectiveAuthorName || t("createPost.defaultAuthor")}{" "}
                        {user?.username && (
                          <span style={{ fontSize: "0.72rem", color: ui.accent, fontWeight: 500 }}>
                            (@{user.username})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    {draftSavedTime && (
                      <span style={{ fontSize: "0.74rem", color: ui.textMuted }}>
                        {t("createPost.draftSaved", { time: draftSavedTime })}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      style={{
                        background: ui.subtleBg,
                        border: `1px solid ${ui.borderStrong}`,
                        borderRadius: "6px",
                        padding: "6px 14px",
                        fontFamily: MONO,
                        fontSize: "0.76rem",
                        fontWeight: 600,
                        color: ui.text,
                        cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                    >
                      {t("createPost.saveDraftBtn")}
                    </button>

                    {editingId ? (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        style={{
                          background: ui.dangerBg,
                          border: `1px solid ${ui.dangerBorder}`,
                          color: ui.dangerText,
                          borderRadius: "6px",
                          padding: "6px 14px",
                          fontFamily: MONO,
                          fontSize: "0.76rem",
                          fontWeight: 600,
                          cursor: "pointer",
                          transition: "all 0.15s",
                        }}
                      >
                        {t("createPost.cancelEditBtn")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResetForm}
                        style={{
                          background: ui.outlineBg,
                          border: `1px solid ${ui.borderStrong}`,
                          color: ui.textSub,
                          borderRadius: "6px",
                          padding: "6px 14px",
                          fontFamily: MONO,
                          fontSize: "0.76rem",
                          fontWeight: 600,
                          cursor: "pointer",
                          transition: "all 0.15s",
                        }}
                      >
                        {t("createPost.resetFormBtn")}
                      </button>
                    )}
                  </div>
                </div>

                {/* KHUNG NHẬP CƠ BẢN: TIÊU ĐỀ & CHUYÊN MỤC */}
                <div
                  style={{
                    background: ui.cardBg,
                    border: `1px solid ${ui.border}`,
                    borderRadius: "14px",
                    padding: "24px 26px",
                    marginBottom: "24px",
                    boxShadow: ui.cardShadow,
                  }}
                >
                  <div style={{ display: "grid", gap: "20px" }}>
                    {/* TIÊU ĐỀ */}
                    <div>
                      <label
                        style={{
                          display: "block",
                          fontFamily: MONO,
                          fontSize: "0.82rem",
                          fontWeight: 700,
                          color: ui.text,
                          marginBottom: "8px",
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                        }}
                      >
                        {t("createPost.fieldTitle")} <span style={{ color: ui.accent }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={t("createPost.fieldTitlePlaceholder")}
                        required
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "12px 14px",
                          fontFamily: MONO,
                          fontSize: "1rem",
                          fontWeight: 700,
                          color: ui.text,
                          background: ui.inputBg,
                          border: `1px solid ${ui.borderStrong}`,
                          borderRadius: "8px",
                          outline: "none",
                        }}
                      />
                    </div>

                    {/* HÀNG 2 CỘT: CHUYÊN MỤC & THỜI GIAN ĐỌC */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px" }}>
                      <div>
                        <label
                          style={{
                            display: "block",
                            fontFamily: MONO,
                            fontSize: "0.82rem",
                            fontWeight: 700,
                            color: ui.text,
                            marginBottom: "8px",
                            textTransform: "uppercase",
                            letterSpacing: "0.04em",
                          }}
                        >
                          {t("createPost.fieldCategory")} <span style={{ color: ui.accent }}>*</span>
                        </label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "11px 14px",
                            fontFamily: MONO,
                            fontSize: "0.85rem",
                            color: ui.text,
                            background: ui.inputBg,
                            border: `1px solid ${ui.borderStrong}`,
                            borderRadius: "8px",
                            outline: "none",
                            cursor: "pointer",
                          }}
                        >
                          {categories.map((cat) => (
                            <option
                              key={cat.key}
                              value={cat.key}
                              style={{ background: ui.cardBg, color: ui.text }}
                            >
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          style={{
                            display: "block",
                            fontFamily: MONO,
                            fontSize: "0.82rem",
                            fontWeight: 700,
                            color: ui.text,
                            marginBottom: "8px",
                            textTransform: "uppercase",
                            letterSpacing: "0.04em",
                          }}
                        >
                          {t("createPost.fieldMinutes")}
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="120"
                          value={minutes}
                          onChange={(e) => setMinutes(Math.max(1, parseInt(e.target.value, 10) || 1))}
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "11px 14px",
                            fontFamily: MONO,
                            fontSize: "0.85rem",
                            color: ui.text,
                            background: ui.inputBg,
                            border: `1px solid ${ui.borderStrong}`,
                            borderRadius: "8px",
                            outline: "none",
                          }}
                        />
                      </div>
                    </div>

                    {/* TÓM TẮT BÀI VIẾT (EXCERPT) */}
                    <div>
                      <label
                        style={{
                          display: "block",
                          fontFamily: MONO,
                          fontSize: "0.82rem",
                          fontWeight: 700,
                          color: ui.text,
                          marginBottom: "8px",
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                        }}
                      >
                        {t("createPost.fieldExcerpt")}
                      </label>
                      <textarea
                        rows={2}
                        value={excerpt}
                        onChange={(e) => setExcerpt(e.target.value)}
                        placeholder={t("createPost.fieldExcerptPlaceholder")}
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "10px 14px",
                          fontFamily: MONO,
                          fontSize: "0.85rem",
                          color: ui.text,
                          background: ui.inputBg,
                          border: `1px solid ${ui.borderStrong}`,
                          borderRadius: "8px",
                          outline: "none",
                          resize: "vertical",
                          lineHeight: "1.5",
                        }}
                      />
                    </div>

                    {/* ẢNH BÌA BÀI VIẾT (COVER IMAGE) */}
                    <div>
                      <label
                        style={{
                          display: "block",
                          fontFamily: MONO,
                          fontSize: "0.82rem",
                          fontWeight: 700,
                          color: ui.text,
                          marginBottom: "8px",
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                        }}
                      >
                        {t("createPost.fieldCover")}
                      </label>

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "12px",
                          padding: "16px",
                          background: ui.inputBg,
                          border: `1px dashed ${ui.dashedBorder}`,
                          borderRadius: "10px",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                          <label
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "8px",
                              background: ui.solidBtnBg,
                              color: ui.solidBtnText,
                              padding: "9px 18px",
                              borderRadius: "6px",
                              fontFamily: MONO,
                              fontSize: "0.8rem",
                              fontWeight: 700,
                              cursor: "pointer",
                              transition: "all 0.15s",
                            }}
                          >
                            {t("createPost.uploadCoverBtn")}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleImageUpload}
                              style={{ display: "none" }}
                            />
                          </label>

                          <span style={{ fontSize: "0.78rem", color: ui.textMuted }}>
                            {t("createPost.orPasteUrl")}
                          </span>

                          <input
                            type="text"
                            value={img.startsWith("data:") ? "" : img}
                            onChange={(e) => setImg(e.target.value)}
                            placeholder={t("createPost.coverUrlPlaceholder")}
                            style={{
                              flex: 1,
                              minWidth: "220px",
                              padding: "9px 12px",
                              fontFamily: MONO,
                              fontSize: "0.8rem",
                              color: ui.text,
                              background: ui.cardBg,
                              border: `1px solid ${ui.borderStrong}`,
                              borderRadius: "6px",
                              outline: "none",
                            }}
                          />

                          {img && (
                            <button
                              type="button"
                              onClick={() => setImg("")}
                              style={{
                                background: ui.dangerBg,
                                border: `1px solid ${ui.dangerBorder}`,
                                color: ui.dangerText,
                                borderRadius: "6px",
                                padding: "8px 12px",
                                fontFamily: MONO,
                                fontSize: "0.76rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              {t("createPost.removeCoverBtn")}
                            </button>
                          )}
                        </div>

                        {/* PREVIEW ẢNH BÌA */}
                        {img && (
                          <div style={{ marginTop: "8px" }}>
                            <div style={{ fontSize: "0.72rem", color: ui.textMuted, marginBottom: "4px" }}>
                              {t("createPost.coverPreviewLabel")}
                            </div>
                            <img
                              src={img}
                              alt={t("createPost.coverAlt")}
                              style={{
                                width: "100%",
                                maxHeight: "240px",
                                objectFit: "cover",
                                borderRadius: "8px",
                                border: `1px solid ${ui.borderStrong}`,
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* THẺ PHÂN LOẠI (TAGS) */}
                    <div>
                      <label
                        style={{
                          display: "block",
                          fontFamily: MONO,
                          fontSize: "0.82rem",
                          fontWeight: 700,
                          color: ui.text,
                          marginBottom: "8px",
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                        }}
                      >
                        {t("createPost.fieldTags")}
                      </label>
                      <input
                        type="text"
                        value={tags}
                        onChange={(e) => setTags(e.target.value)}
                        placeholder={t("createPost.fieldTagsPlaceholder")}
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "10px 14px",
                          fontFamily: MONO,
                          fontSize: "0.85rem",
                          color: ui.text,
                          background: ui.inputBg,
                          border: `1px solid ${ui.borderStrong}`,
                          borderRadius: "8px",
                          outline: "none",
                          marginBottom: "10px",
                        }}
                      />

                      {/* Gợi ý tags nhanh (bấm để chọn hoặc bỏ chọn) */}
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
                        <span style={{ fontSize: "0.72rem", color: ui.textMuted, marginRight: "4px" }}>
                          {t("createPost.suggestedTagsLabel")}
                        </span>
                        {SUGGESTED_TAGS.map((tagItem) => {
                          const selected = activeTagList.includes(tagItem);
                          return (
                            <button
                              key={tagItem}
                              type="button"
                              onClick={() => handleToggleTag(tagItem)}
                              style={{
                                background: selected ? ui.accentSoftBg : ui.subtleBg,
                                border: `1px solid ${selected ? ui.accent : ui.borderStrong}`,
                                borderRadius: "100px",
                                padding: "3px 10px",
                                fontFamily: MONO,
                                fontSize: "0.7rem",
                                fontWeight: selected ? 700 : 500,
                                color: selected ? ui.accent : ui.textSub,
                                cursor: "pointer",
                                transition: "all 0.15s",
                              }}
                            >
                              {selected ? `✓ ${tagItem}` : `+ ${tagItem}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. TRÌNH DỰNG NỘI DUNG CHI TIẾT BÀI VIẾT (ARTICLE CONTENT BUILDER) */}
                <div style={{ marginBottom: "32px" }}>
                  <div
                    style={{
                      fontFamily: MONO,
                      fontSize: "0.95rem",
                      fontWeight: 800,
                      color: ui.text,
                      marginBottom: "12px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <span>⚡</span>
                    <span>{t("createPost.contentBuilderLabel")}</span>
                  </div>

                  <ArticleContentBuilder
                    value={contentHtml}
                    onChange={(newHtml) => setContentHtml(newHtml)}
                  />
                </div>

                {/* 3. NÚT SUBMIT ĐĂNG BÀI */}
                <div
                  style={{
                    background: ui.cardBg,
                    border: `1px solid ${ui.border}`,
                    borderRadius: "14px",
                    padding: "20px 24px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "14px",
                    boxShadow: ui.cardShadow,
                  }}
                >
                  <div style={{ fontSize: "0.8rem", color: ui.textMuted }}>
                    {editingId ? (
                      <span>{t("createPost.submitNoticeEdit")}</span>
                    ) : (
                      <span>{t("createPost.submitNoticeNew")}</span>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      style={{
                        background: ui.subtleBg,
                        border: `1px solid ${ui.borderStrong}`,
                        borderRadius: "8px",
                        padding: "12px 22px",
                        fontFamily: MONO,
                        fontSize: "0.85rem",
                        fontWeight: 700,
                        color: ui.text,
                        cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                    >
                      {t("createPost.saveDraftBtn")}
                    </button>

                    <button
                      type="submit"
                      disabled={submitting}
                      style={{
                        background: ui.accent,
                        color: ui.accentText,
                        border: "none",
                        borderRadius: "8px",
                        padding: "12px 32px",
                        fontFamily: MONO,
                        fontSize: "0.92rem",
                        fontWeight: 800,
                        cursor: submitting ? "not-allowed" : "pointer",
                        opacity: submitting ? 0.75 : 1,
                        boxShadow: ui.accentShadow,
                        transition: "all 0.15s",
                      }}
                    >
                      {submitting
                        ? t("createPost.submitting")
                        : editingId
                        ? t("createPost.submitBtnEdit")
                        : t("createPost.submitBtnNew")}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* 2. TAB QUẢN LÝ BÀI VIẾT CỦA TÔI (MY POSTS TAB) */}
            {activeTab === "my-posts" && (
              <div
                style={{
                  background: ui.cardBg,
                  border: `1px solid ${ui.border}`,
                  borderRadius: "14px",
                  padding: "26px",
                  boxShadow: ui.cardShadow,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "12px",
                    marginBottom: "20px",
                    borderBottom: `1px solid ${ui.border}`,
                    paddingBottom: "12px",
                  }}
                >
                  <h3
                    style={{
                      fontFamily: MONO,
                      fontSize: "1.1rem",
                      fontWeight: 700,
                      color: ui.text,
                      margin: 0,
                    }}
                  >
                    {t("createPost.myPostsTitle", { count: myPosts.length })}
                  </h3>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setActiveTab("write");
                    }}
                    style={{
                      background: ui.accent,
                      color: ui.accentText,
                      border: "none",
                      borderRadius: "6px",
                      padding: "8px 16px",
                      fontFamily: MONO,
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      boxShadow: ui.accentShadow,
                      transition: "all 0.15s",
                    }}
                  >
                    {t("createPost.newPostBtn")}
                  </button>
                </div>

                {loadingPosts ? (
                  <div style={{ textAlign: "center", padding: "40px", color: ui.textMuted, fontFamily: MONO }}>
                    {t("createPost.loadingPosts")}
                  </div>
                ) : myPosts.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "50px 20px" }}>
                    <div style={{ fontSize: "3rem", marginBottom: "12px" }}>📝</div>
                    <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: "1.05rem", color: ui.text, marginBottom: "8px" }}>
                      {t("createPost.emptyPostsTitle")}
                    </div>
                    <p style={{ color: ui.textSub, fontSize: "0.88rem", marginBottom: "20px" }}>
                      {t("createPost.emptyPostsDesc")}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("write")}
                      style={{
                        background: ui.accent,
                        color: ui.accentText,
                        border: "none",
                        borderRadius: "8px",
                        padding: "10px 24px",
                        fontFamily: MONO,
                        fontWeight: 700,
                        fontSize: "0.85rem",
                        cursor: "pointer",
                        boxShadow: ui.accentShadow,
                        transition: "all 0.15s",
                      }}
                    >
                      {t("createPost.startWritingBtn")}
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    {myPosts.map((post) => (
                      <div
                        key={post._id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "16px 18px",
                          background: ui.inputBg,
                          border: `1px solid ${ui.border}`,
                          borderRadius: "10px",
                          gap: "16px",
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "16px", flex: 1, minWidth: "240px" }}>
                          {/* Thumbnail */}
                          <div
                            style={{
                              width: 68,
                              height: 52,
                              borderRadius: "6px",
                              background: ui.subtleBg,
                              overflow: "hidden",
                              flexShrink: 0,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              border: `1px solid ${ui.borderStrong}`,
                            }}
                          >
                            {post.img ? (
                              <img
                                src={post.img}
                                alt=""
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            ) : (
                              <span style={{ fontSize: "24px" }}>🔌</span>
                            )}
                          </div>

                          <div>
                            {(() => {
                              const status = post.approvalStatus || "approved";
                              const statusBadge =
                                status === "pending"
                                  ? {
                                      label: t("createPost.statusPending"),
                                      bg: "var(--status-warn-bg)",
                                      border: "var(--status-warn-border)",
                                      color: "var(--status-warn)",
                                    }
                                  : status === "rejected"
                                  ? {
                                      label: t("createPost.statusRejected"),
                                      bg: ui.dangerBg,
                                      border: ui.dangerBorder,
                                      color: ui.dangerText,
                                    }
                                  : {
                                      label: t("createPost.statusApproved"),
                                      bg: ui.successBg,
                                      border: ui.successBorder,
                                      color: ui.successText,
                                    };

                              return (
                                <>
                                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px", flexWrap: "wrap" }}>
                                    <span
                                      style={{
                                        fontSize: "0.68rem",
                                        fontWeight: 700,
                                        color: statusBadge.color,
                                        background: statusBadge.bg,
                                        border: `1px solid ${statusBadge.border}`,
                                        padding: "2px 8px",
                                        borderRadius: "4px",
                                      }}
                                    >
                                      {statusBadge.label}
                                    </span>
                                    <span
                                      style={{
                                        fontSize: "0.68rem",
                                        fontWeight: 700,
                                        color: ui.accent,
                                        background: ui.accentSoftBg,
                                        padding: "2px 8px",
                                        borderRadius: "4px",
                                        textTransform: "uppercase",
                                      }}
                                    >
                                      {post.category}
                                    </span>
                                    <span style={{ fontSize: "0.72rem", color: ui.textMuted }}>
                                      {post.published} · {post.minutes || 5} {t("common.minRead")}
                                    </span>
                                  </div>

                                  <Link
                                    to={`/blog/${post.slug}`}
                                    style={{
                                      fontFamily: MONO,
                                      fontWeight: 700,
                                      fontSize: "0.95rem",
                                      color: ui.text,
                                      textDecoration: "none",
                                      display: "block",
                                      lineHeight: "1.35",
                                    }}
                                  >
                                    {post.title}
                                  </Link>

                                  {status === "rejected" && post.rejectionReason && (
                                    <div style={{ fontSize: "0.74rem", color: ui.dangerText, marginTop: "4px" }}>
                                      {t("createPost.rejectionReasonLabel")} {post.rejectionReason}
                                    </div>
                                  )}

                                  <div style={{ fontSize: "0.74rem", color: ui.textMuted, marginTop: "4px" }}>
                                    👁️ {post.reads || 0} {t("common.reads")}
                                  </div>
                                </>
                              );
                            })()}
                          </div>
                        </div>

                        {/* HÀNH ĐỘNG: XEM, SỬA, XÓA */}
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <Link
                            to={`/blog/${post.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              background: ui.outlineBg,
                              border: `1px solid ${ui.borderStrong}`,
                              color: ui.text,
                              borderRadius: "6px",
                              padding: "6px 14px",
                              fontFamily: MONO,
                              fontSize: "0.76rem",
                              fontWeight: 600,
                              textDecoration: "none",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            {t("createPost.viewPostBtn")}
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleStartEdit(post)}
                            style={{
                              background: ui.subtleBg,
                              border: `1px solid ${ui.borderStrong}`,
                              color: ui.text,
                              borderRadius: "6px",
                              padding: "6px 14px",
                              fontFamily: MONO,
                              fontSize: "0.76rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            {t("createPost.editPostBtn")}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeletePost(post._id, post.title)}
                            style={{
                              background: ui.dangerBg,
                              border: `1px solid ${ui.dangerBorder}`,
                              color: ui.dangerText,
                              borderRadius: "6px",
                              padding: "6px 12px",
                              fontFamily: MONO,
                              fontSize: "0.76rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            {t("createPost.deletePostBtn")}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </>
  );
}
