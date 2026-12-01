/**
 * Defense-in-depth client-side HTML sanitizer before dangerouslySetInnerHTML.
 */
const BLOCKED_BLOCKS_RE =
  /<\s*(script|iframe|frame|frameset|object|embed|applet|form|input|button|textarea|select|style|link|meta|base|svg|math)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;

const BLOCKED_TAGS_RE =
  /<\s*\/?\s*(script|iframe|frame|frameset|object|embed|applet|form|input|button|textarea|select|style|link|meta|base|svg|math)\b[^>]*\/?>/gi;

export function sanitizeRichHtml(raw) {
  if (!raw) return "";
  return String(raw)
    .replace(BLOCKED_BLOCKS_RE, "")
    .replace(BLOCKED_TAGS_RE, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(['"]?)\s*(?:javascript|vbscript|data:text\/html)[^'">\s]*\2/gi, '$1="#"');
}
