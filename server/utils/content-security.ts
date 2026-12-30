function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function stripDangerousAttributes(html: string): string {
  return html
    .replace(/\s*on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|action|formaction|ping|srcdoc)\s*=\s*(?:"\s*(?:javascript:|data:|vbscript:)[^"]*"|'\s*(?:javascript:|data:|vbscript:)[^']*'|\s*(?:javascript:|data:|vbscript:)[^\s>]+)/gi, '$1="#"')
}

function stripDangerousElements(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<embed\b[^>]*>/gi, '')
}

function stripUnsafeSchemes(html: string): string {
  return html
    .replace(/(?:javascript:|data:text\/html|vbscript:)/gi, '')
}

function resolveSingleUrl(rawUrl: string, baseUrl: string): string {
  const trimmed = rawUrl.trim()
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    /^(?:https?:)?\/\//i.test(trimmed)
  ) {
    return trimmed
  }
  try {
    const resolved = new URL(trimmed, baseUrl)
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return '#'
    return resolved.toString()
  } catch {
    return trimmed
  }
}

function resolveSrcset(value: string, baseUrl: string): string {
  return value
    .split(',')
    .map((entry) => {
      const part = entry.trim()
      if (!part) return ''
      const match = part.match(/^(\S+)(\s+.*)?$/)
      if (!match) return part
      const resolved = resolveSingleUrl(match[1], baseUrl)
      return match[2] ? `${resolved}${match[2]}` : resolved
    })
    .filter(Boolean)
    .join(', ')
}

export function resolveRelativeUrls(html: string, baseUrl: string): string {
  if (!baseUrl || !isSafeRemoteUrl(baseUrl)) return html
  return html
    .replace(/\b(src|href)\s*=\s*("([^"]*)"|'([^']*)')/gi, (_m, attr, _q, dq, sq) => {
      const value = dq ?? sq ?? ''
      const resolved = resolveSingleUrl(value, baseUrl)
      return `${attr}="${escapeHtml(resolved)}"`
    })
    .replace(/\bsrcset\s*=\s*("([^"]*)"|'([^']*)')/gi, (_m, _q, dq, sq) => {
      const value = dq ?? sq ?? ''
      const resolved = resolveSrcset(value, baseUrl)
      return `srcset="${escapeHtml(resolved)}"`
    })
}

export function extractSourceLinkUrl(html: string): string {
  const match = html.match(/<a\s[^>]*href="(https?:\/\/[^"]+)"[^>]*>(?:[^<]*Read original article)<\/a>/i)
  return match?.[1] ?? ''
}

export function normalizeCachedRemoteHtml(html: string): string {
  const sourceUrl = extractSourceLinkUrl(html)
  let out = html.replace(/>🔗\s*Read original article<\/a>/gi, '>Read original article ↗</a>')
  if (sourceUrl && isSafeRemoteUrl(sourceUrl)) {
    out = resolveRelativeUrls(out, sourceUrl)
  }
  return out
}

export function sanitizeRemoteHtml(html: string, baseUrl?: string): string {
  const sanitized = stripUnsafeSchemes(stripDangerousAttributes(stripDangerousElements(html)))
  return baseUrl ? resolveRelativeUrls(sanitized, baseUrl) : sanitized
}

export function isSafeRemoteUrl(value: string): boolean {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return false

    const host = url.hostname.toLowerCase()
    if (host === 'localhost' || host === '0.0.0.0' || host === '::1' || host === '[::1]') return false
    if (/^127\./.test(host)) return false
    if (/^10\./.test(host)) return false
    if (/^192\.168\./.test(host)) return false
    if (/^169\.254\./.test(host)) return false
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return false

    return true
  } catch {
    return false
  }
}

export function buildSafeSourceLink(url: string): string {
  if (!isSafeRemoteUrl(url)) return ''
  const safeUrl = escapeHtml(url)
  return `<p><a href="${safeUrl}" target="_blank" rel="noopener noreferrer">Read original article ↗</a></p>\n`
}

export function getNotionCoverUrl(page: { cover?: { external?: { url?: string }; file?: { url?: string } } | null }): string {
  return page.cover?.external?.url || page.cover?.file?.url || ''
}
