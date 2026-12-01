/**
 * Allowlist-based HTML sanitizer for user/admin article content (`contentHtml`).
 * Blocks Stored XSS vectors (<script>, <iframe>, <svg>, <object>, <style>,
 * inline event handlers on*, javascript:/vbscript:/data:text/html URIs).
 */

const FORBIDDEN_BLOCK_RE =
  /<\s*(script|iframe|frame|frameset|object|embed|applet|form|input|button|textarea|select|option|style|link|meta|base|svg|math|template|noscript)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;

const FORBIDDEN_VOID_RE =
  /<\s*\/?\s*(script|iframe|frame|frameset|object|embed|applet|form|input|button|textarea|select|option|style|link|meta|base|svg|math|template|noscript)\b[^>]*\/?>/gi;

const ALLOWED_TAGS = new Set([
  "h2",
  "h3",
  "h4",
  "p",
  "br",
  "hr",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "code",
  "pre",
  "blockquote",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "figure",
  "figcaption",
  "div",
  "span",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
]);

const ALLOWED_CLASSES = /^[a-zA-Z0-9_\-\s]{1,80}$/;
const ALLOWED_ID = /^[a-zA-Z0-9_-]{1,40}$/;

function isSafeHref(raw) {
  const val = String(raw || "").trim();
  if (!val) return false;
  // Block control chars & whitespace obfuscation inside scheme
  const compact = val.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
  if (
    compact.startsWith("javascript:") ||
    compact.startsWith("vbscript:") ||
    compact.startsWith("data:")
  ) {
    return false;
  }
  return (
    val.startsWith("https://") ||
    val.startsWith("http://") ||
    val.startsWith("/") ||
    val.startsWith("#") ||
    val.startsWith("mailto:")
  );
}

function isSafeImgSrc(raw) {
  const val = String(raw || "").trim();
  if (!val) return false;
  const compact = val.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
  if (compact.startsWith("data:")) {
    // Allow raster base64 images only — never data:image/svg+xml or data:text/html
    return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(val);
  }
  if (compact.startsWith("javascript:") || compact.startsWith("vbscript:")) {
    return false;
  }
  return val.startsWith("https://") || val.startsWith("http://") || val.startsWith("/");
}

function escapeAttr(val) {
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function sanitizeAttributes(tag, rawAttrs) {
  if (!rawAttrs || !rawAttrs.trim()) return "";
  const safeParts = [];
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;

  while ((match = attrRe.exec(rawAttrs)) !== null) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";

    // Strip all event handlers (onclick, onerror, onload, etc.) and style/srcdoc
    if (name.startsWith("on") || name === "style" || name === "srcdoc" || name === "formaction") {
      continue;
    }

    if (name === "class" && ALLOWED_CLASSES.test(value)) {
      safeParts.push(`class="${escapeAttr(value.trim())}"`);
    } else if (name === "id" && ALLOWED_ID.test(value)) {
      safeParts.push(`id="${escapeAttr(value.trim())}"`);
    } else if (tag === "a" && name === "href" && isSafeHref(value)) {
      safeParts.push(`href="${escapeAttr(value.trim())}"`);
      safeParts.push('rel="noopener noreferrer"');
    } else if (tag === "a" && name === "target" && value === "_blank") {
      safeParts.push('target="_blank"');
    } else if (tag === "img" && name === "src" && isSafeImgSrc(value)) {
      safeParts.push(`src="${escapeAttr(value.trim())}"`);
      safeParts.push('loading="lazy"');
    } else if (tag === "img" && name === "alt") {
      safeParts.push(`alt="${escapeAttr(value.slice(0, 200))}"`);
    }
  }

  return safeParts.length > 0 ? " " + safeParts.join(" ") : "";
}

export function sanitizeArticleHtml(rawHtml) {
  if (!rawHtml) return "";
  let html = String(rawHtml)
    .replace(/\u0000/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  // Run block removal twice to handle nested tricks
  html = html.replace(FORBIDDEN_BLOCK_RE, "").replace(FORBIDDEN_BLOCK_RE, "");
  html = html.replace(FORBIDDEN_VOID_RE, "");

  // Filter remaining tags against allowlist
  html = html.replace(/<\s*(\/?)\s*([a-zA-Z0-9-]+)([^>]*)>/g, (full, slash, rawTag, attrs) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return "";
    }
    if (slash) {
      return `</${tag}>`;
    }
    const selfClose = tag === "br" || tag === "hr" || tag === "img" ? " /" : "";
    return `<${tag}${sanitizeAttributes(tag, attrs)}${selfClose}>`;
  });

  return html.trim();
}

/**
 * Strips all HTML tags, scripts, null bytes, and dangerous control characters
 * from plain-text inputs (names, phone numbers, order codes, contact messages).
 */
export function sanitizePlainText(raw, maxLen = 3000) {
  if (raw === null || raw === undefined) return "";
  let text = String(raw)
    .replace(/\u0000/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(FORBIDDEN_BLOCK_RE, "")
    .replace(FORBIDDEN_VOID_RE, "")
    .replace(/<[^>]*>/g, "")
    // Remove non-printable ASCII control chars except \n, \r, \t
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .trim();

  if (maxLen > 0 && text.length > maxLen) {
    text = text.slice(0, maxLen).trim();
  }
  return text;
}

/**
 * Recursively strips MongoDB operator keys ($ne, $gt, etc.) and dotted keys
 * from untrusted request objects to prevent NoSQL operator injection.
 */
export function stripMongoOperators(value) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      value[i] = stripMongoOperators(value[i]);
    }
    return value;
  }
  if (value && typeof value === "object" && value.constructor === Object) {
    for (const key of Object.keys(value)) {
      if (key.startsWith("$") || key.includes(".") || key === "__proto__" || key === "constructor" || key === "prototype") {
        delete value[key];
      } else {
        value[key] = stripMongoOperators(value[key]);
      }
    }
  }
  return value;
}
