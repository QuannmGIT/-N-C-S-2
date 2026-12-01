import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

// Giới hạn luồng libvips vừa phải để không chiếm hết CPU khi nhiều ảnh tải đồng thời
sharp.concurrency(2);

export const IMAGE_PRESETS = {
  product: { maxWidth: 720, maxHeight: 720, quality: 82 },
  article: { maxWidth: 1120, maxHeight: 720, quality: 80 },
  forum: { maxWidth: 1120, maxHeight: 900, quality: 80 },
  avatar: { maxWidth: 256, maxHeight: 256, quality: 82 },
};

const PUBLIC_ROOT = path.resolve(
  import.meta.dirname,
  "../../../electrical-store/public"
);
const DIST_ROOT = path.resolve(
  import.meta.dirname,
  "../../../electrical-store/dist"
);

function resolveSafePath(rootDir, relativeCleanPath) {
  const resolved = path.resolve(rootDir, relativeCleanPath);
  if (resolved !== rootDir && !resolved.startsWith(rootDir + path.sep)) {
    return null;
  }
  return resolved;
}

export function extractBuffer(data) {
  if (!data) return null;
  if (Buffer.isBuffer(data)) return data;
  if (typeof data.value === "function") {
    const val = data.value(true);
    if (Buffer.isBuffer(val)) return val;
  }
  if (Buffer.isBuffer(data.buffer)) return data.buffer;
  if (
    data.buffer &&
    (data.buffer instanceof ArrayBuffer || ArrayBuffer.isView(data.buffer))
  ) {
    return Buffer.from(
      data.buffer,
      data.byteOffset || 0,
      data.byteLength ?? data.buffer.byteLength
    );
  }
  try {
    return Buffer.from(data);
  } catch {
    return null;
  }
}

/**
 * Nén Buffer ảnh sang định dạng WebP tối ưu (giữ nguyên kênh trong suốt alpha).
 * Bỏ qua SVG để giữ độ nét vector.
 */
export async function optimizeImageBuffer(
  inputBuffer,
  contentType = "image/png",
  presetName = "product"
) {
  const buf = extractBuffer(inputBuffer);
  if (!buf || buf.length === 0) return null;

  if (
    contentType === "image/svg+xml" ||
    buf.subarray(0, 120).toString("utf8").includes("<svg")
  ) {
    return { data: buf, contentType: "image/svg+xml" };
  }

  const preset = IMAGE_PRESETS[presetName] || IMAGE_PRESETS.product;

  try {
    const webpBuf = await sharp(buf, { failOn: "none" })
      .rotate()
      .resize({
        width: preset.maxWidth,
        height: preset.maxHeight,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({
        quality: preset.quality,
        alphaQuality: 85,
        effort: 4,
      })
      .toBuffer();

    // Chỉ thay thế nếu nén thành công (hoặc chuyển từ PNG/JPEG sang WebP nhỏ gọn)
    if (webpBuf && webpBuf.length > 0 && webpBuf.length < buf.length) {
      return { data: webpBuf, contentType: "image/webp" };
    }
    if (contentType === "image/webp") {
      return { data: buf, contentType: "image/webp" };
    }
    return { data: webpBuf, contentType: "image/webp" };
  } catch {
    return { data: buf, contentType: contentType || "image/png" };
  }
}

/**
 * Đọc ảnh từ chuỗi Base64 Data URL hoặc đường dẫn file tĩnh và nén sang WebP
 * trước khi nạp vào BSON BinData của MongoDB.
 */
export async function loadOptimizedBinaryImage(
  imageInput,
  presetName = "product"
) {
  if (!imageInput) return null;

  if (typeof imageInput === "object" && imageInput.data) {
    return optimizeImageBuffer(
      imageInput.data,
      imageInput.contentType || "image/png",
      presetName
    );
  }

  if (typeof imageInput !== "string") return null;
  const trimmed = imageInput.trim();
  if (!trimmed) return null;

  // 1. Data URL Base64
  if (trimmed.startsWith("data:")) {
    const match = trimmed.match(
      /^data:(image\/[a-zA-Z0-9+.-]+);base64,([\s\S]+)$/
    );
    if (!match) return null;
    const rawBuf = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
    return optimizeImageBuffer(rawBuf, match[1].toLowerCase(), presetName);
  }

  // 2. Đường dẫn cục bộ (/assets/...) — không đọc ngược lại URL /api/.../image
  if (trimmed.includes("/api/")) return null;

  try {
    const cleanPath = trimmed.replace(/^\/+/, "").split("?")[0];
    const candidates = [
      resolveSafePath(PUBLIC_ROOT, cleanPath),
      resolveSafePath(DIST_ROOT, cleanPath),
    ].filter(Boolean);

    for (const fullPath of candidates) {
      if (fs.existsSync(fullPath)) {
        const rawBuf = fs.readFileSync(fullPath);
        const ext = path.extname(fullPath).toLowerCase();
        const mime =
          ext === ".jpg" || ext === ".jpeg"
            ? "image/jpeg"
            : ext === ".webp"
            ? "image/webp"
            : ext === ".svg"
            ? "image/svg+xml"
            : "image/png";
        return optimizeImageBuffer(rawBuf, mime, presetName);
      }
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Nén Data URL Base64 sang Data URL WebP gọn nhẹ (dùng cho Forum images[] & inline HTML).
 */
export async function optimizeDataUrlImage(dataUrl, presetName = "forum") {
  if (typeof dataUrl !== "string") return null;
  const trimmed = dataUrl.trim();
  if (!trimmed.startsWith("data:image/")) {
    return trimmed.startsWith("/assets/") ? trimmed : null;
  }
  const optimized = await loadOptimizedBinaryImage(trimmed, presetName);
  if (!optimized?.data) return null;
  return `data:${optimized.contentType};base64,${optimized.data.toString("base64")}`;
}

/**
 * Tự động tìm và nén mọi ảnh Base64 nhúng trong contentHtml của bài viết Blog.
 */
export async function optimizeInlineHtmlImages(html) {
  if (!html || typeof html !== "string" || !html.includes("data:image/")) {
    return html;
  }

  const dataUrlRegex = /src=(["'])(data:image\/[a-zA-Z0-9+.-]+;base64,[^"']+)\1/gi;
  const matches = [...html.matchAll(dataUrlRegex)];
  if (matches.length === 0) return html;

  let result = html;
  for (const m of matches) {
    const originalDataUrl = m[2];
    const compressed = await optimizeDataUrlImage(originalDataUrl, "article");
    if (compressed && compressed.length < originalDataUrl.length) {
      result = result.replace(originalDataUrl, compressed);
    }
  }
  return result;
}

/**
 * Resize nhanh theo chiều rộng ?w=... khi trình duyệt yêu cầu thumbnail nhỏ (card/search/cart).
 */
export async function resizeForWidth(buffer, contentType, requestedWidth) {
  const width = Number(requestedWidth);
  if (
    !width ||
    width <= 0 ||
    width >= 1200 ||
    contentType === "image/svg+xml"
  ) {
    return { data: buffer, contentType };
  }

  const clampedWidth = Math.min(1120, Math.max(80, Math.round(width)));
  try {
    const out = await sharp(buffer, { failOn: "none" })
      .resize({
        width: clampedWidth,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: clampedWidth <= 200 ? 76 : 80, alphaQuality: 84, effort: 3 })
      .toBuffer();

    if (out && out.length > 0 && out.length < buffer.length) {
      return { data: out, contentType: "image/webp" };
    }
  } catch {
    // Fallback trả ảnh gốc nếu không thể resize
  }
  return { data: buffer, contentType };
}

// ============================================================================
// BỘ NHỚ ĐỆM ẢNH LRU CÓ GIỚI HẠN DUNG LƯỢNG + CHỐNG STAMPEDE + ETAG HTTP 304
// ============================================================================
const MAX_CACHE_BYTES = 48 * 1024 * 1024; // Tối đa 48 MB RAM
const MAX_CACHE_ENTRIES = 320;
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 phút trong RAM

const lruMap = new Map(); // key -> { data, contentType, etag, expiresAt, size }
const inflightMap = new Map(); // key -> Promise
let currentCacheBytes = 0;

function computeEtag(buf) {
  const hash = crypto.createHash("sha1").update(buf).digest("base64url");
  return `"vc-${buf.length.toString(36)}-${hash.slice(0, 16)}"`;
}

function evictIfNeeded(incomingBytes) {
  while (
    lruMap.size > 0 &&
    (currentCacheBytes + incomingBytes > MAX_CACHE_BYTES ||
      lruMap.size >= MAX_CACHE_ENTRIES)
  ) {
    const oldestKey = lruMap.keys().next().value;
    const oldest = lruMap.get(oldestKey);
    if (oldest) currentCacheBytes -= oldest.size;
    lruMap.delete(oldestKey);
  }
}

function getCachedEntry(key) {
  const entry = lruMap.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    currentCacheBytes -= entry.size;
    lruMap.delete(key);
    return null;
  }
  // Đưa lên đầu LRU
  lruMap.delete(key);
  lruMap.set(key, entry);
  return entry;
}

function setCachedEntry(key, data, contentType) {
  if (!data || data.length === 0 || data.length > 4 * 1024 * 1024) {
    return {
      data,
      contentType,
      etag: computeEtag(data || Buffer.alloc(0)),
    };
  }
  const existing = lruMap.get(key);
  if (existing) {
    currentCacheBytes -= existing.size;
    lruMap.delete(key);
  }
  evictIfNeeded(data.length);
  const entry = {
    data,
    contentType,
    etag: computeEtag(data),
    size: data.length,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };
  lruMap.set(key, entry);
  currentCacheBytes += entry.size;
  return entry;
}

export function invalidateCachedPrefix(prefix) {
  for (const [key, entry] of lruMap.entries()) {
    if (key.startsWith(prefix)) {
      currentCacheBytes -= entry.size;
      lruMap.delete(key);
    }
  }
}

export function invalidateProductImage(slug) {
  if (slug) invalidateCachedPrefix(`prod:${slug}:`);
}

export function invalidateArticleImage(slug) {
  if (slug) invalidateCachedPrefix(`art:${slug}:`);
}

export function invalidateAvatarImage(userId) {
  if (userId) invalidateCachedPrefix(`avatar:${userId}:`);
}

/**
 * Cắt tâm vuông (cover) và thu phóng ảnh đại diện người dùng về đúng chuẩn 256x256 WebP siêu nhẹ.
 */
export async function optimizeAvatarDataUrl(dataUrl, size = 256) {
  if (!dataUrl || typeof dataUrl !== "string") return null;
  const trimmed = dataUrl.trim();
  if (trimmed.length > 8 * 1024 * 1024) return null;

  const match = trimmed.match(
    /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([a-zA-Z0-9+/=\s]+)$/i
  );
  if (!match) return null;

  const rawBuf = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!rawBuf || rawBuf.length === 0) return null;

  const clampedSize = Math.min(512, Math.max(64, Number(size) || 256));
  const webpBuf = await sharp(rawBuf, { failOn: "none" })
    .rotate()
    .resize({
      width: clampedSize,
      height: clampedSize,
      fit: "cover",
      position: "centre",
    })
    .webp({
      quality: IMAGE_PRESETS.avatar.quality,
      alphaQuality: 85,
      effort: 4,
    })
    .toBuffer();

  if (!webpBuf || webpBuf.length === 0) return null;
  return { data: webpBuf, contentType: "image/webp" };
}

export function clearAllImageCache() {
  lruMap.clear();
  currentCacheBytes = 0;
}

/**
 * Lấy ảnh từ bộ nhớ đệm LRU (hoặc nạp một lần duy nhất từ DB nếu nhiều request đến cùng lúc)
 * và phản hồi kèm ETag / 304 Not Modified + Cache-Control tối ưu.
 */
export async function serveCachedImage(req, res, { cacheNamespace, slug, width, loader }) {
  const bucketWidth = width
    ? Math.min(1120, Math.max(80, Math.round(Number(width) / 40) * 40))
    : 0;
  const variantKey = `${cacheNamespace}:${slug}:w${bucketWidth}`;
  const baseKey = `${cacheNamespace}:${slug}:w0`;

  let entry = getCachedEntry(variantKey);

  if (!entry) {
    let inflight = inflightMap.get(variantKey);
    if (!inflight) {
      inflight = (async () => {
        // Lấy bản chuẩn (w0) trước để không phải query MongoDB lại cho các kích thước khác nhau
        let baseEntry = getCachedEntry(baseKey);
        if (!baseEntry) {
          let baseInflight = inflightMap.get(baseKey);
          if (!baseInflight) {
            baseInflight = (async () => {
              const raw = await loader();
              if (!raw?.data || raw.data.length === 0) return null;
              return setCachedEntry(
                baseKey,
                raw.data,
                raw.contentType || "image/webp"
              );
            })();
            inflightMap.set(baseKey, baseInflight);
          }
          try {
            baseEntry = await baseInflight;
          } finally {
            inflightMap.delete(baseKey);
          }
        }

        if (!baseEntry) return null;
        if (!bucketWidth) return baseEntry;

        const resized = await resizeForWidth(
          baseEntry.data,
          baseEntry.contentType,
          bucketWidth
        );
        return setCachedEntry(variantKey, resized.data, resized.contentType);
      })();
      inflightMap.set(variantKey, inflight);
    }

    try {
      entry = await inflight;
    } finally {
      inflightMap.delete(variantKey);
    }
  }

  if (!entry) {
    res.status(404).send("Image not found");
    return;
  }

  res.setHeader("Content-Type", entry.contentType);
  res.setHeader("ETag", entry.etag);
  res.setHeader(
    "Cache-Control",
    "public, max-age=86400, stale-while-revalidate=604800"
  );

  const ifNoneMatch = req.headers["if-none-match"];
  if (ifNoneMatch && ifNoneMatch === entry.etag) {
    res.status(304).end();
    return;
  }

  res.setHeader("Content-Length", entry.data.length);
  res.end(entry.data);
}
