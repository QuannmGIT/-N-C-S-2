import { useState, useEffect, useRef } from "react";
import { useTranslation } from "../lib/i18n.jsx";
import { compressImageFile } from "../lib/imageOptimize.js";
import { useDevice } from "../lib/device.jsx";

const MONO = "'JetBrains Mono', monospace";

let blockSeq = 1;
function createBlockId(suffix = "") {
  blockSeq += 1;
  return suffix ? `b_${blockSeq}_${suffix}` : `b_${blockSeq}`;
}

/**
 * Sinh mã HTML cho một khối nội dung cụ thể để hiển thị xem trước trực quan
 */
function generateBlockHtml(block, allBlocks) {
  const text = block.content || "";
  switch (block.type) {
    case "h2": {
      const h2List = allBlocks.filter((b) => b.type === "h2");
      const h2Idx = h2List.findIndex((b) => b.id === block.id);
      const sId = `s${h2Idx >= 0 ? h2Idx : 0}`;
      return `<h2 id="${sId}">${text || "Why ESP32?"}</h2>`;
    }
    case "h3":
      return `<h3>${text || "Tiêu đề mục nhỏ"}</h3>`;
    case "p": {
      const formatted = text ? text.replace(/\n/g, "<br/>") : "Nội dung đoạn văn...";
      return `<p>${formatted}</p>`;
    }
    case "code": {
      const escaped = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      return `<pre><code>${escaped || "// Viết mã code tại đây..."}</code></pre>`;
    }
    case "info": {
      const formatted = text ? text.replace(/\n/g, "<br/>") : "Nội dung ghi chú lưu ý...";
      return `<div class="info-box">\n  <span class="icon">💡</span>\n  <p>${formatted}</p>\n</div>`;
    }
    case "quote": {
      const formatted = text ? text.replace(/\n/g, "<br/>") : "Nội dung trích dẫn...";
      return `<blockquote>\n  <p>${formatted}</p>\n</blockquote>`;
    }
    case "list": {
      const lines = (text || "Mục 1\nMục 2\nMục 3")
        .split("\n")
        .map((l) => l.trim().replace(/^[•\-*]\s*/, ""))
        .filter(Boolean);
      return `<ul>\n${lines.map((li) => `  <li>${li}</li>`).join("\n")}\n</ul>`;
    }
    case "image": {
      const src = text.trim() || "/assets/img/esp32 getting started.png";
      return `<figure style="margin: 16px 0; text-align: center;"><img src="${src}" alt="Hình ảnh minh họa" style="max-width: 100%; max-height: 380px; object-fit: contain; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);" /></figure>`;
    }
    default: {
      const formatted = text ? text.replace(/\n/g, "<br/>") : "";
      return `<p>${formatted}</p>`;
    }
  }
}

/**
 * Ghép toàn bộ các khối thành chuỗi nội dung hoàn chỉnh để lưu bài viết
 */
function compileBlocksToHtml(blocks) {
  let h2Count = 0;
  return blocks
    .map((b) => {
      const text = b.content || "";
      if (!text.trim()) return "";
      switch (b.type) {
        case "h2": {
          const sId = `s${h2Count++}`;
          return `<h2 id="${sId}">${text.trim()}</h2>`;
        }
        case "h3":
          return `<h3>${text.trim()}</h3>`;
        case "p":
          return `<p>${text.trim().replace(/\n/g, "<br/>")}</p>`;
        case "code": {
          const escaped = text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
          return `<pre><code>${escaped.trim()}</code></pre>`;
        }
        case "info":
          return `<div class="info-box">\n  <span class="icon">💡</span>\n  <p>${text.trim().replace(/\n/g, "<br/>")}</p>\n</div>`;
        case "quote":
          return `<blockquote>\n  <p>${text.trim().replace(/\n/g, "<br/>")}</p>\n</blockquote>`;
        case "list": {
          const lines = text
            .split("\n")
            .map((l) => l.trim().replace(/^[•\-*]\s*/, ""))
            .filter(Boolean);
          if (lines.length === 0) return "";
          return `<ul>\n${lines.map((li) => `  <li>${li}</li>`).join("\n")}\n</ul>`;
        }
        case "image": {
          const src = text.trim() || "/assets/img/esp32 getting started.png";
          return `<figure style="margin: 20px 0; text-align: center;">\n  <img src="${src}" alt="Hình ảnh minh họa" style="max-width: 100%; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);" />\n</figure>`;
        }
        default:
          return `<p>${text.trim().replace(/\n/g, "<br/>")}</p>`;
      }
    })
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Phân tích nội dung bài viết có sẵn thành danh sách khối trực quan
 */
function parseHtmlToBlocks(htmlString) {
  if (!htmlString || !htmlString.trim()) {
    return [
      {
        id: createBlockId("1"),
        type: "h2",
        content: "Why ESP32?",
      },
      {
        id: createBlockId("2"),
        type: "p",
        content: "ESP32 là vi điều khiển mạnh mẽ giá rẻ tích hợp WiFi và Bluetooth dành cho các dự án IoT...",
      },
    ];
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlString, "text/html");
    const bodyChildren = Array.from(doc.body.children);

    if (bodyChildren.length === 0) {
      return [
        {
          id: createBlockId(),
          type: "p",
          content: htmlString.trim(),
        },
      ];
    }

    const blocks = [];
    bodyChildren.forEach((el, idx) => {
      const tagName = el.tagName.toLowerCase();
      const id = createBlockId(String(idx));

      if (tagName === "h2") {
        blocks.push({
          id,
          type: "h2",
          content: el.textContent.trim(),
        });
      } else if (tagName === "h3") {
        blocks.push({
          id,
          type: "h3",
          content: el.textContent.trim(),
        });
      } else if (tagName === "p") {
        blocks.push({
          id,
          type: "p",
          content: el.textContent.trim(),
        });
      } else if (tagName === "pre") {
        const codeEl = el.querySelector("code");
        blocks.push({
          id,
          type: "code",
          content: codeEl ? codeEl.textContent : el.textContent,
        });
      } else if (el.classList.contains("info-box")) {
        const pEl = el.querySelector("p");
        blocks.push({
          id,
          type: "info",
          content: pEl ? pEl.textContent.trim() : el.textContent.trim(),
        });
      } else if (tagName === "blockquote") {
        const pEl = el.querySelector("p");
        blocks.push({
          id,
          type: "quote",
          content: pEl ? pEl.textContent.trim() : el.textContent.trim(),
        });
      } else if (tagName === "ul" || tagName === "ol") {
        const lis = Array.from(el.querySelectorAll("li")).map((li) => li.textContent.trim());
        blocks.push({
          id,
          type: "list",
          content: lis.join("\n"),
        });
      } else if (tagName === "figure" || tagName === "img") {
        const imgEl = tagName === "img" ? el : el.querySelector("img");
        blocks.push({
          id,
          type: "image",
          content: imgEl ? imgEl.getAttribute("src") || "" : "",
        });
      } else {
        const cleanText = el.textContent.trim();
        if (cleanText) {
          blocks.push({
            id,
            type: "p",
            content: cleanText,
          });
        }
      }
    });

    return blocks.length > 0
      ? blocks
      : [
          {
            id: createBlockId(),
            type: "p",
            content: "",
          },
        ];
  } catch {
    return [
      {
        id: createBlockId(),
        type: "p",
        content: htmlString.replace(/<[^>]+>/g, "").trim(),
      },
    ];
  }
}

/**
 * Component Trình Dựng Nội Dung Chi Tiết Bài Viết Theo Khối (Chỉ gồm Block Builder & Live Preview)
 */
export default function ArticleContentBuilder({ value, onChange, forceDark = false }) {
  const { t } = useTranslation();
  const { isMobile } = useDevice();
  void forceDark;

  const bui = {
    outerBg: "var(--card-solid)",
    outerBorder: "var(--border-strong)",
    outerShadow: "var(--shadow-card)",
    blockBg: "var(--option-bg)",
    blockBorder: "var(--border)",
    blockH2Border: "var(--accent-border)",
    blockCodeBorder: "var(--accent2-border)",
    inputBg: "var(--input-bg)",
    subInputBg: "var(--subtle-bg)",
    inputBorder: "var(--border-strong)",
    subtleBg: "var(--subtle-bg)",
    btnBg: "var(--elevated-bg)",
    btnBorder: "var(--border)",
    text: "var(--text)",
    textSub: "var(--text-sub)",
    textMuted: "var(--text-muted)",
    divider: "var(--border2)",
    accent: "var(--accent)",
    accentText: "var(--accent-contrast)",
    accentSoftBg: "var(--accent-soft)",
    accentBorder: "var(--accent-border)",
    accent2: "var(--accent2)",
    accent2Text: "var(--accent2-contrast)",
    accent2SoftBg: "var(--accent2-soft)",
    accent2Border: "var(--accent2-border)",
    warn: "var(--status-warn)",
    warnSoftBg: "var(--status-warn-bg)",
    warnBorder: "var(--status-warn-border)",
    solidBtnBg: "var(--solid-btn-bg)",
    solidBtnText: "var(--solid-btn-text)",
    dangerBg: "var(--status-err-bg)",
    dangerBorder: "var(--status-err-border)",
    dangerText: "var(--status-err)",
    previewBg: "var(--input-bg)",
    previewBorder: "var(--border)",
    previewText: "var(--text-sub)",
    previewHeading: "var(--text)",
    previewMuted: "var(--text-muted)",
    previewInlineCodeBg: "var(--subtle-bg)",
    previewPreBg: "var(--code-bg)",
    previewQuoteBorder: "var(--accent2-border)",
    previewQuoteBg: "var(--accent2-soft)",
    previewInfoBorder: "var(--status-info-border)",
    previewInfoBg: "var(--status-info-bg)",
  };

  const blockTypes = [
    { key: "h2", label: t("articleBuilder.types.h2"), icon: "📑", desc: t("articleBuilder.types.h2Desc") },
    { key: "h3", label: t("articleBuilder.types.h3"), icon: "📌", desc: t("articleBuilder.types.h3Desc") },
    { key: "p", label: t("articleBuilder.types.p"), icon: "📝", desc: t("articleBuilder.types.pDesc") },
    { key: "code", label: t("articleBuilder.types.code"), icon: "💻", desc: t("articleBuilder.types.codeDesc") },
    { key: "info", label: t("articleBuilder.types.info"), icon: "💡", desc: t("articleBuilder.types.infoDesc") },
    { key: "quote", label: t("articleBuilder.types.quote"), icon: "💬", desc: t("articleBuilder.types.quoteDesc") },
    { key: "list", label: t("articleBuilder.types.list"), icon: "📋", desc: t("articleBuilder.types.listDesc") },
    { key: "image", label: t("articleBuilder.types.image"), icon: "🖼️", desc: t("articleBuilder.types.imageDesc") },
  ];

  // Chế độ xem: "builder" (Dựng khối) | "preview" (Xem trước bài viết)
  const [editorMode, setEditorMode] = useState("builder");
  const [blocks, setBlocks] = useState(() => parseHtmlToBlocks(value));

  const lastEmittedRef = useRef(value ?? compileBlocksToHtml(blocks));

  // Đồng bộ từ bên ngoài vào blocks khi value thay đổi (Load draft, Reset form, Cancel edit, Chọn bài để sửa)
  useEffect(() => {
    if (typeof value === "string" && value !== lastEmittedRef.current) {
      lastEmittedRef.current = value;
      setBlocks(parseHtmlToBlocks(value));
    }
  }, [value]);

  const commitBlocks = (updater) => {
    setBlocks((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      const compiled = compileBlocksToHtml(next);
      lastEmittedRef.current = compiled;
      if (compiled !== value) {
        onChange(compiled);
      }
      return next;
    });
  };

  // Cập nhật nội dung một khối
  const handleUpdateBlockContent = (id, newContent) => {
    commitBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, content: newContent } : b))
    );
  };

  // Tải ảnh từ thiết bị cho khối Hình ảnh (tự động nén sang WebP nhẹ & mượt)
  const handleBlockImageUpload = async (id, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const optimized = await compressImageFile(file, {
        maxWidth: 1080,
        maxHeight: 780,
        quality: 0.82,
      });
      handleUpdateBlockContent(id, optimized.dataUrl);
    } catch {
      // Bỏ qua nếu file ảnh bị hỏng
    }
  };

  // Thay đổi loại tính năng của khối (bấm nút bên phải)
  const handleChangeBlockType = (id, newType) => {
    commitBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, type: newType } : b))
    );
  };

  // Thêm khối mới ở dưới cùng
  const handleAddBlock = (defaultType = "p") => {
    const newBlock = {
      id: createBlockId(),
      type: defaultType,
      content: defaultType === "h2" ? (t("createPost.initialHeading") || "Why ESP32?") : "",
    };
    commitBlocks((prev) => [...prev, newBlock]);
  };

  // Xóa một khối
  const handleDeleteBlock = (id) => {
    if (blocks.length <= 1) {
      commitBlocks([
        {
          id: createBlockId(),
          type: "p",
          content: "",
        },
      ]);
      return;
    }
    commitBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  // Di chuyển khối lên / xuống
  const handleMoveBlock = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= blocks.length) return;
    commitBlocks((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
  };

  const h2Count = blocks.filter((b) => b.type === "h2").length;
  const scopeClass = "acb-theme-scope";

  return (
    <div
      className={scopeClass}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "14px",
        background: bui.outerBg,
        border: `1px solid ${bui.outerBorder}`,
        borderRadius: "12px",
        padding: isMobile ? "12px" : "16px",
        fontFamily: MONO,
        width: "100%",
        boxSizing: "border-box",
        overflowX: "hidden",
        boxShadow: bui.outerShadow,
      }}
    >
      {/* 1. THANH ĐIỀU HƯỚNG CHẾ ĐỘ XEM TRÊN CÙNG (CHỈ GỒM BLOCK BUILDER & LIVE PREVIEW) */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          borderBottom: `1px solid ${bui.divider}`,
          paddingBottom: "12px",
        }}
      >
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setEditorMode("builder")}
            style={{
              background: editorMode === "builder" ? bui.accent : bui.subtleBg,
              color: editorMode === "builder" ? bui.accentText : bui.textSub,
              border: `1px solid ${editorMode === "builder" ? bui.accent : bui.btnBorder}`,
              padding: "7px 14px",
              borderRadius: "6px",
              fontFamily: "inherit",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              transition: "all 0.15s",
            }}
          >
            {t("articleBuilder.tabBuilder")}
          </button>

          <button
            type="button"
            onClick={() => setEditorMode("preview")}
            style={{
              background: editorMode === "preview" ? bui.accent2 : bui.subtleBg,
              color: editorMode === "preview" ? bui.accent2Text : bui.textSub,
              border: `1px solid ${editorMode === "preview" ? bui.accent2 : bui.btnBorder}`,
              padding: "7px 14px",
              borderRadius: "6px",
              fontFamily: "inherit",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              transition: "all 0.15s",
            }}
          >
            {t("articleBuilder.tabPreview")}
          </button>
        </div>

        <div style={{ fontSize: "0.74rem", color: bui.textMuted, display: "flex", alignItems: "center", gap: "10px" }}>
          <span>{t("articleBuilder.totalBlocks", { count: blocks.length })}</span>
          <span>•</span>
          <span>{t("articleBuilder.totalH2", { count: h2Count })}</span>
        </div>
      </div>

      {/* 2. CHẾ ĐỘ 1: TRÌNH DỰNG KHỐI (BUILDER VIEW) */}
      {editorMode === "builder" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {blocks.map((block, index) => {
            const currentTypeObj = blockTypes.find((item) => item.key === block.type) || blockTypes[2];
            const generatedHtml = generateBlockHtml(block, blocks);

            return (
              <div
                key={block.id}
                style={{
                  background: bui.blockBg,
                  border:
                    block.type === "h2"
                      ? `1px solid ${bui.blockH2Border}`
                      : block.type === "code"
                      ? `1px solid ${bui.blockCodeBorder}`
                      : `1px solid ${bui.blockBorder}`,
                  borderRadius: "10px",
                  padding: isMobile ? "12px" : "16px",
                  display: "grid",
                  gridTemplateColumns: isMobile ? "minmax(0, 1fr)" : "minmax(0, 1fr) 215px",
                  gap: isMobile ? "14px" : "18px",
                  width: "100%",
                  boxSizing: "border-box",
                  overflowX: "hidden",
                }}
              >
                {/* CỘT TRÁI: KHUNG NHẬP NỘI DUNG VÀ XEM TRƯỚC TRỰC QUAN */}
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", minWidth: 0, width: "100%", boxSizing: "border-box" }}>
                  {/* Thanh tiêu đề khối */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span
                        style={{
                          fontSize: "0.74rem",
                          background: bui.subtleBg,
                          color: bui.text,
                          border: `1px solid ${bui.btnBorder}`,
                          padding: "2px 7px",
                          borderRadius: "4px",
                          fontWeight: 700,
                        }}
                      >
                        #{index + 1}
                      </span>

                      <span
                        style={{
                          fontSize: "0.78rem",
                          color: block.type === "h2" ? bui.accent : bui.accent2,
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        {currentTypeObj.icon} {currentTypeObj.label}
                      </span>
                    </div>

                    {/* Nút di chuyển lên / xuống và xóa khối */}
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMoveBlock(index, -1)}
                        title={t("articleBuilder.moveUp")}
                        style={{
                          background: bui.btnBg,
                          border: `1px solid ${bui.btnBorder}`,
                          color: bui.text,
                          opacity: index === 0 ? 0.4 : 1,
                          padding: "3px 8px",
                          borderRadius: "4px",
                          cursor: index === 0 ? "not-allowed" : "pointer",
                          fontSize: "0.72rem",
                        }}
                      >
                        ⬆️
                      </button>

                      <button
                        type="button"
                        disabled={index === blocks.length - 1}
                        onClick={() => handleMoveBlock(index, 1)}
                        title={t("articleBuilder.moveDown")}
                        style={{
                          background: bui.btnBg,
                          border: `1px solid ${bui.btnBorder}`,
                          color: bui.text,
                          opacity: index === blocks.length - 1 ? 0.4 : 1,
                          padding: "3px 8px",
                          borderRadius: "4px",
                          cursor: index === blocks.length - 1 ? "not-allowed" : "pointer",
                          fontSize: "0.72rem",
                        }}
                      >
                        ⬇️
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteBlock(block.id)}
                        title={t("articleBuilder.deleteBlock")}
                        style={{
                          background: bui.dangerBg,
                          border: `1px solid ${bui.dangerBorder}`,
                          color: bui.dangerText,
                          padding: "3px 8px",
                          borderRadius: "4px",
                          cursor: "pointer",
                          fontSize: "0.72rem",
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>

                  {/* VÙNG NHẬP NỘI DUNG */}
                  {block.type === "image" ? (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        flexWrap: "wrap",
                        padding: "10px 12px",
                        background: bui.inputBg,
                        border: `1px solid ${bui.inputBorder}`,
                        borderRadius: "6px",
                      }}
                    >
                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          background: bui.solidBtnBg,
                          color: bui.solidBtnText,
                          padding: "7px 12px",
                          borderRadius: "6px",
                          fontFamily: MONO,
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {t("createPost.uploadCoverBtn")}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleBlockImageUpload(block.id, e)}
                          style={{ display: "none" }}
                        />
                      </label>

                      <input
                        type="text"
                        value={block.content.startsWith("data:") ? "" : block.content}
                        onChange={(e) => handleUpdateBlockContent(block.id, e.target.value)}
                        placeholder={t("createPost.coverUrlPlaceholder")}
                        style={{
                          flex: 1,
                          minWidth: "180px",
                          padding: "7px 10px",
                          fontFamily: MONO,
                          fontSize: "0.8rem",
                          color: bui.text,
                          background: bui.subInputBg,
                          border: `1px solid ${bui.inputBorder}`,
                          borderRadius: "6px",
                          outline: "none",
                        }}
                      />

                      {block.content && (
                        <button
                          type="button"
                          onClick={() => handleUpdateBlockContent(block.id, "")}
                          style={{
                            background: bui.dangerBg,
                            border: `1px solid ${bui.dangerBorder}`,
                            color: bui.dangerText,
                            borderRadius: "6px",
                            padding: "6px 10px",
                            fontFamily: MONO,
                            fontSize: "0.74rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {t("createPost.removeCoverBtn")}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div>
                      <textarea
                        rows={
                          block.type === "h2" || block.type === "h3"
                            ? 2
                            : block.type === "code"
                            ? 6
                            : block.type === "list"
                            ? 4
                            : 3
                        }
                        value={block.content}
                        onChange={(e) => handleUpdateBlockContent(block.id, e.target.value)}
                        placeholder={
                          block.type === "h2"
                            ? t("articleBuilder.placeholders.h2")
                            : block.type === "h3"
                            ? t("articleBuilder.placeholders.h3")
                            : block.type === "p"
                            ? t("articleBuilder.placeholders.p")
                            : block.type === "code"
                            ? t("articleBuilder.placeholders.code")
                            : block.type === "info"
                            ? t("articleBuilder.placeholders.info")
                            : block.type === "quote"
                            ? t("articleBuilder.placeholders.quote")
                            : t("articleBuilder.placeholders.list")
                        }
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "10px 12px",
                          background: bui.inputBg,
                          border: `1px solid ${bui.inputBorder}`,
                          borderRadius: "6px",
                          color:
                            block.type === "h2"
                              ? bui.accent
                              : block.type === "code"
                              ? bui.accent2
                              : bui.text,
                          fontFamily: MONO,
                          fontSize: block.type === "h2" ? "0.92rem" : "0.82rem",
                          fontWeight: block.type === "h2" ? 700 : 400,
                          resize: "vertical",
                          lineHeight: "1.5",
                          outline: "none",
                        }}
                      />
                    </div>
                  )}

                  {/* GIAO DIỆN HIỂN THỊ THỰC TẾ TRÊN TRANG BÀI BÁO */}
                  <div
                    style={{
                      background: bui.previewBg,
                      border: `1px solid ${bui.previewBorder}`,
                      borderRadius: "10px",
                      padding: isMobile ? "12px 14px" : "16px 20px",
                      minWidth: 0,
                      width: "100%",
                      boxSizing: "border-box",
                      fontFamily: MONO,
                      color: bui.previewHeading,
                    }}
                  >
                    <div
                      style={{
                        fontSize: "0.72rem",
                        color: bui.previewMuted,
                        marginBottom: "12px",
                        paddingBottom: "8px",
                        borderBottom: `1px solid ${bui.divider}`,
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <span>👁️</span>
                      <span style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: bui.accent }}>
                        {t("articleBuilder.previewLabel")}
                      </span>
                    </div>

                    <div
                      className="block-preview-box"
                      dangerouslySetInnerHTML={{ __html: generatedHtml }}
                      style={{
                        minHeight: "24px",
                      }}
                    />
                  </div>
                </div>

                {/* CỘT PHẢI: CÁC NÚT TÍNH NĂNG ĐỂ CHỌN KIỂU ĐỊNH DẠNG */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                    borderLeft: isMobile ? "none" : `1px solid ${bui.divider}`,
                    borderTop: isMobile ? `1px solid ${bui.divider}` : "none",
                    paddingLeft: isMobile ? 0 : "14px",
                    paddingTop: isMobile ? "12px" : 0,
                  }}
                >
                  <div
                    style={{
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      color: bui.textMuted,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      marginBottom: "4px",
                    }}
                  >
                    {t("articleBuilder.formatFeatures")}
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: isMobile ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)",
                      gap: "6px",
                    }}
                  >
                    {blockTypes.map((typeObj) => {
                      const isSelected = block.type === typeObj.key;
                      const activeBg =
                        typeObj.key === "h2"
                          ? bui.accent
                          : typeObj.key === "code"
                          ? bui.accent2
                          : bui.solidBtnBg;
                      const activeColor =
                        typeObj.key === "h2"
                          ? bui.accentText
                          : typeObj.key === "code"
                          ? bui.accent2Text
                          : bui.solidBtnText;

                      return (
                        <button
                          key={typeObj.key}
                          type="button"
                          onClick={() => handleChangeBlockType(block.id, typeObj.key)}
                          title={typeObj.desc}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "7px 10px",
                            borderRadius: "6px",
                            fontFamily: "inherit",
                            fontSize: "0.74rem",
                            fontWeight: isSelected ? 800 : 600,
                            cursor: "pointer",
                            textAlign: "left",
                            transition: "all 0.15s ease",
                            background: isSelected ? activeBg : bui.btnBg,
                            color: isSelected ? activeColor : bui.textSub,
                            border: `1px solid ${isSelected ? activeBg : bui.btnBorder}`,
                            minWidth: 0,
                          }}
                        >
                          <span style={{ fontSize: "0.9rem", flexShrink: 0 }}>{typeObj.icon}</span>
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {typeObj.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}

          {/* DẤU "+" Ở DƯỚI ĐỂ THÊM NỘI DUNG MỚI */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "10px",
              padding: "16px",
              background: bui.blockBg,
              border: `2px dashed ${bui.accentBorder}`,
              borderRadius: "10px",
            }}
          >
            <button
              type="button"
              onClick={() => handleAddBlock("p")}
              style={{
                background: bui.accent,
                border: "none",
                color: bui.accentText,
                fontWeight: 800,
                fontSize: "0.86rem",
                padding: "10px 24px",
                borderRadius: "8px",
                fontFamily: "inherit",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                transition: "transform 0.12s ease",
              }}
              onMouseOver={(e) => (e.currentTarget.style.transform = "scale(1.02)")}
              onMouseOut={(e) => (e.currentTarget.style.transform = "scale(1)")}
            >
              <span style={{ fontSize: "1.2rem", fontWeight: 900 }}>+</span> {t("articleBuilder.addBlockBtn")}
            </button>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
              <span style={{ fontSize: "0.72rem", color: bui.textMuted, alignSelf: "center" }}>
                {t("articleBuilder.quickAdd")}
              </span>
              <button
                type="button"
                onClick={() => handleAddBlock("h2")}
                style={{
                  background: bui.accentSoftBg,
                  border: `1px solid ${bui.accentBorder}`,
                  color: bui.accent,
                  padding: "4px 10px",
                  borderRadius: "6px",
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                + 📑 {t("articleBuilder.types.h2")}
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock("p")}
                style={{
                  background: bui.btnBg,
                  border: `1px solid ${bui.btnBorder}`,
                  color: bui.text,
                  padding: "4px 10px",
                  borderRadius: "6px",
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                + 📝 {t("articleBuilder.types.p")}
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock("code")}
                style={{
                  background: bui.accent2SoftBg,
                  border: `1px solid ${bui.accent2Border}`,
                  color: bui.accent2,
                  padding: "4px 10px",
                  borderRadius: "6px",
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                + 💻 {t("articleBuilder.types.code")}
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock("info")}
                style={{
                  background: bui.warnSoftBg,
                  border: `1px solid ${bui.warnBorder}`,
                  color: bui.warn,
                  padding: "4px 10px",
                  borderRadius: "6px",
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                + 💡 {t("articleBuilder.types.info")}
              </button>
              <button
                type="button"
                onClick={() => handleAddBlock("image")}
                style={{
                  background: bui.btnBg,
                  border: `1px solid ${bui.btnBorder}`,
                  color: bui.text,
                  padding: "4px 10px",
                  borderRadius: "6px",
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  fontFamily: "inherit",
                  cursor: "pointer",
                }}
              >
                + 🖼️ {t("articleBuilder.types.image")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. CHẾ ĐỘ 2: XEM TRƯỚC BÀI VIẾT (LIVE PREVIEW) */}
      {editorMode === "preview" && (
        <div
          style={{
            background: bui.previewBg,
            border: `1px solid ${bui.previewBorder}`,
            borderRadius: "12px",
            padding: isMobile ? "20px 16px" : "36px 42px",
            minHeight: "300px",
            color: bui.previewHeading,
            lineHeight: "1.7",
            fontFamily: MONO,
          }}
        >
          <div
            style={{
              fontSize: "0.76rem",
              color: bui.accent,
              fontWeight: 700,
              marginBottom: "24px",
              paddingBottom: "12px",
              borderBottom: `1px solid ${bui.divider}`,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span>👁️</span>
            <span>{t("articleBuilder.previewSlugHeader")}</span>
          </div>

          <div
            className="post-content-preview"
            dangerouslySetInnerHTML={{ __html: compileBlocksToHtml(blocks) }}
            style={{
              fontSize: "0.92rem",
            }}
          />
        </div>
      )}

      {/* STYLES MÔ PHỎNG GIAO DIỆN BÀI VIẾT BLOG ĐỒNG BỘ THEO CHẾ ĐỘ SÁNG / TỐI */}
      <style>{`
        .${scopeClass} .block-preview-box,
        .${scopeClass} .post-content-preview {
          color: ${bui.previewText};
          font-family: 'JetBrains Mono', monospace;
        }

        .${scopeClass} .block-preview-box h2,
        .${scopeClass} .post-content-preview h2 {
          font-family: 'JetBrains Mono', monospace;
          font-weight: 700;
          font-size: ${isMobile ? "1.2rem" : "1.5rem"};
          letter-spacing: -0.02em;
          color: ${bui.previewHeading};
          margin: 18px 0 12px;
          padding-bottom: 6px;
          border-bottom: 2px solid ${bui.accentBorder};
        }

        .${scopeClass} .block-preview-box h3,
        .${scopeClass} .post-content-preview h3 {
          font-family: 'JetBrains Mono', monospace;
          font-weight: 700;
          font-size: ${isMobile ? "1rem" : "1.1rem"};
          color: ${bui.previewHeading};
          margin: 16px 0 10px;
        }

        .${scopeClass} .block-preview-box p,
        .${scopeClass} .post-content-preview p {
          font-family: 'JetBrains Mono', monospace;
          font-size: ${isMobile ? "0.86rem" : "0.92rem"};
          color: ${bui.previewText};
          line-height: 1.85;
          margin-bottom: 14px;
        }

        .${scopeClass} .block-preview-box ul,
        .${scopeClass} .post-content-preview ul,
        .${scopeClass} .block-preview-box ol,
        .${scopeClass} .post-content-preview ol {
          padding-left: 24px;
          margin-bottom: 16px;
        }

        .${scopeClass} .block-preview-box li,
        .${scopeClass} .post-content-preview li {
          font-family: 'JetBrains Mono', monospace;
          font-size: ${isMobile ? "0.86rem" : "0.92rem"};
          color: ${bui.previewText};
          line-height: 1.75;
          margin-bottom: 6px;
        }

        .${scopeClass} .block-preview-box code,
        .${scopeClass} .post-content-preview code {
          font-family: 'JetBrains Mono', monospace;
          background: ${bui.previewInlineCodeBg};
          border: 1px solid ${bui.previewBorder};
          border-radius: 5px;
          padding: 2px 8px;
          font-size: 0.84rem;
          color: ${bui.accent};
        }

        .${scopeClass} .block-preview-box pre,
        .${scopeClass} .post-content-preview pre {
          background: ${bui.previewPreBg};
          border-radius: 14px;
          padding: 18px 20px;
          margin: 18px 0;
          border: 1px solid rgba(255, 255, 255, 0.1);
          overflow-x: auto;
        }

        .${scopeClass} .block-preview-box pre code,
        .${scopeClass} .post-content-preview pre code {
          background: none;
          border: none;
          padding: 0;
          color: var(--code-text);
          font-size: 0.84rem;
          line-height: 1.7;
        }

        .${scopeClass} .block-preview-box blockquote,
        .${scopeClass} .post-content-preview blockquote {
          border: 1px solid ${bui.previewQuoteBorder};
          padding: 14px 18px;
          margin: 18px 0;
          background: ${bui.previewQuoteBg};
          border-radius: 12px;
        }

        .${scopeClass} .block-preview-box blockquote p,
        .${scopeClass} .post-content-preview blockquote p {
          color: ${bui.previewText};
          font-style: italic;
          margin: 0;
        }

        .${scopeClass} .block-preview-box .info-box,
        .${scopeClass} .post-content-preview .info-box {
          background: ${bui.previewInfoBg};
          border: 1px solid ${bui.previewInfoBorder};
          border-radius: 14px;
          padding: 16px 20px;
          margin: 18px 0;
          display: flex;
          gap: 14px;
          align-items: flex-start;
        }

        .${scopeClass} .block-preview-box .info-box .icon,
        .${scopeClass} .post-content-preview .info-box .icon {
          font-size: 1.3rem;
          flex-shrink: 0;
          margin-top: 2px;
        }

        .${scopeClass} .block-preview-box .info-box p,
        .${scopeClass} .post-content-preview .info-box p {
          margin: 0;
          font-size: 0.88rem;
          color: ${bui.previewText};
          line-height: 1.7;
          display: block;
        }

        .${scopeClass} .block-preview-box figure,
        .${scopeClass} .post-content-preview figure {
          margin: 18px 0;
          text-align: center;
        }

        .${scopeClass} .block-preview-box figure img,
        .${scopeClass} .post-content-preview figure img {
          max-width: 100%;
          max-height: 420px;
          border-radius: 12px;
          border: 1px solid ${bui.previewBorder};
          object-fit: contain;
          background: ${bui.previewInlineCodeBg};
        }

        .${scopeClass} .block-preview-box figcaption,
        .${scopeClass} .post-content-preview figcaption {
          font-size: 0.78rem;
          color: ${bui.previewMuted};
          margin-top: 6px;
          font-style: italic;
        }
      `}</style>
    </div>
  );
}
