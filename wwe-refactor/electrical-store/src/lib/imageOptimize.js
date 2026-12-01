/**
 * Tiện ích nén ảnh sang WebP ngay trên trình duyệt trước khi gửi lên Server / lưu nháp
 * và tạo URL ảnh theo đúng chiều rộng hiển thị (?w=...) để tải mượt hơn.
 */

export async function compressImageFile(
  file,
  { maxWidth = 880, maxHeight = 880, quality = 0.82 } = {}
) {
  if (!file || typeof file !== "object") {
    throw new Error("File ảnh không hợp lệ");
  }

  // Giữ nguyên ảnh SVG vector nếu rất nhỏ
  if (file.type === "image/svg+xml" && file.size <= 120 * 1024) {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl,
      width: maxWidth,
      height: maxHeight,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      originalSizeKb: Math.max(1, Math.round(file.size / 1024)),
      mimeType: "image/svg+xml",
    };
  }

  const originalSizeKb = Math.max(1, Math.round(file.size / 1024));
  const source = await decodeImageSource(file);

  let width = source.width || maxWidth;
  let height = source.height || maxHeight;

  if (width > maxWidth || height > maxHeight) {
    const ratio = Math.min(maxWidth / width, maxHeight / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source.drawable, 0, 0, width, height);
  }

  if (typeof source.cleanup === "function") {
    source.cleanup();
  }

  // Ưu tiên xuất WebP (nhẹ hơn 60-85% và giữ nguyên nền trong suốt của linh kiện)
  let mimeType = "image/webp";
  let dataUrl = canvas.toDataURL("image/webp", quality);
  if (!dataUrl.startsWith("data:image/webp")) {
    mimeType = "image/jpeg";
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }

  const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4);
  const sizeKb = Math.max(1, Math.round(approxBytes / 1024));

  return {
    dataUrl,
    width,
    height,
    sizeKb,
    originalSizeKb,
    mimeType,
  };
}

/**
 * Cắt tâm vuông (center-crop) và thu phóng ảnh đại diện người dùng ngay trên trình duyệt
 * về đúng kích thước 256x256 WebP trước khi gửi lên Server.
 */
export async function scaleAvatarFile(
  file,
  { size = 256, quality = 0.84 } = {}
) {
  if (!file || typeof file !== "object") {
    throw new Error("File ảnh không hợp lệ");
  }
  if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type || "")) {
    throw new Error("Chỉ hỗ trợ định dạng ảnh PNG, JPG, WebP hoặc GIF");
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error("Dung lượng ảnh gốc không vượt quá 12MB");
  }

  const originalSizeKb = Math.max(1, Math.round(file.size / 1024));
  const source = await decodeImageSource(file);

  const srcW = Math.max(1, source.width || size);
  const srcH = Math.max(1, source.height || size);
  const side = Math.min(srcW, srcH);
  const sx = Math.floor((srcW - side) / 2);
  const sy = Math.floor((srcH - side) / 2);

  const targetSize = Math.min(512, Math.max(64, Math.round(size)));
  const canvas = document.createElement("canvas");
  canvas.width = targetSize;
  canvas.height = targetSize;

  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      source.drawable,
      sx,
      sy,
      side,
      side,
      0,
      0,
      targetSize,
      targetSize
    );
  }

  if (typeof source.cleanup === "function") {
    source.cleanup();
  }

  let mimeType = "image/webp";
  let dataUrl = canvas.toDataURL("image/webp", quality);
  if (!dataUrl.startsWith("data:image/webp")) {
    mimeType = "image/jpeg";
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }

  const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4);
  const sizeKb = Math.max(1, Math.round(approxBytes / 1024));

  return {
    dataUrl,
    width: targetSize,
    height: targetSize,
    sizeKb,
    originalSizeKb,
    mimeType,
  };
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Không thể đọc file ảnh"));
    reader.readAsDataURL(file);
  });
}

async function decodeImageSource(file) {
  if (typeof window !== "undefined" && typeof window.createImageBitmap === "function") {
    try {
      const bitmap = await window.createImageBitmap(file);
      return {
        drawable: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close?.(),
      };
    } catch {
      // Fallback sang thẻ Image bên dưới nếu trình duyệt không decode được bitmap
    }
  }

  const objectUrl = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        drawable: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không thể giải mã hình ảnh"));
    };
    img.src = objectUrl;
  });
}

/**
 * Gắn tham số chiều rộng ?w=... vào các endpoint ảnh động (/api/products/.../image, /api/articles/.../image)
 * để tải đúng độ phân giải cần thiết cho thẻ card, thanh tìm kiếm hoặc giỏ hàng.
 */
export function withImageWidth(src, width) {
  if (!src || typeof src !== "string" || !width) return src;
  if (
    !src.includes("/api/products/") &&
    !src.includes("/api/articles/") &&
    !src.includes("/api/auth/avatar/")
  ) {
    return src;
  }
  const sep = src.includes("?") ? "&" : "?";
  if (/[?&]w=\d+/.test(src)) return src;
  return `${src}${sep}w=${Math.round(width)}`;
}
