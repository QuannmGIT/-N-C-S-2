/**
 * Display formatters. Prices live as integers (VND) in the API/database; the
 * server never owns locale formatting, so every display string is produced
 * here in one place (previously duplicated as priceNew/priceOld strings).
 */

export function vnd(n) {
  return `${Number(n ?? 0).toLocaleString('vi-VN')}₫`
}

// "2025-03-28" -> "March 28, 2025" (or "28 tháng 3, 2025" in vi)
export function dateLabel(iso, lang = 'en') {
  if (!iso) return '–'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US'
  return d.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' })
}

// 34200 -> "34.2K", 9800 -> "9.8K", 7600 -> "7.6K" (reads counters)
export function readsLabel(n) {
  const v = Number(n ?? 0)
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}K`
  return String(v)
}

const DIGITS_VI = [
  'không',
  'một',
  'hai',
  'ba',
  'bốn',
  'năm',
  'sáu',
  'bảy',
  'tám',
  'chín',
]

function readThreeDigitsVi(num, showZeroHundred) {
  const hundred = Math.floor(num / 100)
  const ten = Math.floor((num % 100) / 10)
  const unit = num % 10
  const parts = []

  if (hundred > 0 || showZeroHundred) {
    parts.push(`${DIGITS_VI[hundred]} trăm`)
  }

  if (ten > 1) {
    parts.push(`${DIGITS_VI[ten]} mươi`)
    if (unit === 1) parts.push('mốt')
    else if (unit === 4) parts.push('tư')
    else if (unit === 5) parts.push('lăm')
    else if (unit > 0) parts.push(DIGITS_VI[unit])
  } else if (ten === 1) {
    parts.push('mười')
    if (unit === 5) parts.push('lăm')
    else if (unit > 0) parts.push(DIGITS_VI[unit])
  } else if (ten === 0 && unit > 0) {
    if (hundred > 0 || showZeroHundred) {
      parts.push('lẻ')
    }
    parts.push(DIGITS_VI[unit])
  }

  return parts.join(' ')
}

/**
 * Chuyển số tiền VNĐ sang chữ tiếng Việt chuẩn kế toán thương mại
 * Ví dụ: 530000 -> "Năm trăm ba mươi nghìn đồng chẵn."
 */
export function numberToVietnameseCurrencyWords(amount) {
  const n = Math.round(Math.abs(Number(amount) || 0))
  if (n === 0) return 'Không đồng.'

  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ']
  const groups = []
  let temp = n
  while (temp > 0) {
    groups.push(temp % 1000)
    temp = Math.floor(temp / 1000)
  }

  const words = []
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    const grp = groups[i]
    if (grp === 0) continue
    const showZeroHundred = i < groups.length - 1
    const grpText = readThreeDigitsVi(grp, showZeroHundred)
    words.push(units[i] ? `${grpText} ${units[i]}` : grpText)
  }

  const joined = words.join(' ').replace(/\s+/g, ' ').trim()
  const capitalized = joined.charAt(0).toUpperCase() + joined.slice(1)
  const suffix = n % 1000 === 0 ? ' đồng chẵn.' : ' đồng.'
  return capitalized + suffix
}
