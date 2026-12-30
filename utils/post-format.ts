export interface PostSummary {
  slug: string
  title: string
  description: string
  created_at: string
  tags: string[]
  thumbnail: Array<{ url: string }> | null
}

export interface ParsedPostMeta {
  isHackerNews: boolean
  isDevTo: boolean
  score: number | null
  author: string | null
  sourceLabel: string
  sourceKey: 'hn' | 'devto' | 'editorial'
  cleanTitle: string
  cleanDescription: string
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  middot: '·',
}

/**
 * Safely decodes common HTML entities into plain text for safe Vue interpolation.
 * Never used with v-html.
 */
export function decodeHtmlEntities(input: string): string {
  if (!input || !input.includes('&')) return input || ''
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    })
    .replace(/&([a-z]+);/gi, (match, name) => NAMED_ENTITIES[name.toLowerCase()] ?? match)
    .replace(/\s+/g, ' ')
    .trim()
}

export function parsePostMeta(post: PostSummary): ParsedPostMeta {
  const tags = (post.tags || []).map(t => t.toLowerCase())
  const isHackerNews = tags.includes('hacker-news') || /^HN score:/i.test(post.description || '')
  const isDevTo = tags.includes('dev-to')

  const decodedDesc = decodeHtmlEntities(post.description || '')
  const cleanTitle = decodeHtmlEntities(post.title || '')

  let score: number | null = null
  let author: string | null = null
  let cleanDescription = decodedDesc

  const hnMatch = decodedDesc.match(/^HN score:\s*(\d+)\s*(?:[·•-]\s*by\s+(.+))?$/i)
  if (hnMatch) {
    score = parseInt(hnMatch[1], 10)
    author = hnMatch[2]?.trim() || null
    cleanDescription = author
      ? `Trending technical discussion curated from Hacker News, submitted by ${author}.`
      : 'Trending technical discussion curated from Hacker News.'
  }

  const sourceKey: 'hn' | 'devto' | 'editorial' = isHackerNews
    ? 'hn'
    : isDevTo
      ? 'devto'
      : 'editorial'

  const sourceLabel = isHackerNews
    ? 'Hacker News'
    : isDevTo
      ? 'DEV Community'
      : 'Dispatch'

  return {
    isHackerNews,
    isDevTo,
    score,
    author,
    sourceLabel,
    sourceKey,
    cleanTitle,
    cleanDescription,
  }
}

export function formatShortDate(dateStr: string): string {
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatRelativeDate(dateStr: string, nowMs = Date.now()): string {
  const ts = new Date(dateStr).getTime()
  if (Number.isNaN(ts)) return ''
  const diffSec = Math.round((nowMs - ts) / 1000)
  if (diffSec < 60) return 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 30) return `${diffDay}d ago`
  const diffMo = Math.floor(diffDay / 30)
  if (diffMo < 12) return `${diffMo}mo ago`
  return `${Math.floor(diffMo / 12)}y ago`
}

export function formatTagLabel(tag: string): string {
  const map: Record<string, string> = {
    'hacker-news': 'Hacker News',
    'dev-to': 'DEV.to',
    ai: 'AI',
    javascript: 'JavaScript',
    typescript: 'TypeScript',
    tech: 'Tech',
    programming: 'Programming',
  }
  const key = tag.toLowerCase()
  if (map[key]) return map[key]
  return tag.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

export function getDisplayTags(tags: string[]): string[] {
  return (tags || []).filter(Boolean).slice(0, 3)
}

export function getCoverAccent(post: PostSummary): {
  bgClass: string
  glowColor: string
  badgeClass: string
  label: string
} {
  const tags = (post.tags || []).map(t => t.toLowerCase())
  if (tags.includes('hacker-news')) {
    return {
      bgClass: 'from-amber-500/15 via-orange-500/5 to-slate-100 dark:from-amber-500/20 dark:via-orange-500/10 dark:to-slate-900',
      glowColor: 'rgba(245, 158, 11, 0.22)',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
      label: 'HN',
    }
  }
  if (tags.includes('ai')) {
    return {
      bgClass: 'from-indigo-500/15 via-violet-500/10 to-slate-100 dark:from-indigo-500/20 dark:via-violet-500/10 dark:to-slate-900',
      glowColor: 'rgba(99, 102, 241, 0.24)',
      badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
      label: 'AI',
    }
  }
  if (tags.includes('javascript') || tags.includes('typescript')) {
    return {
      bgClass: 'from-sky-500/15 via-cyan-500/10 to-slate-100 dark:from-sky-500/20 dark:via-cyan-500/10 dark:to-slate-900',
      glowColor: 'rgba(14, 165, 233, 0.24)',
      badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
      label: 'JS',
    }
  }
  return {
    bgClass: 'from-emerald-500/15 via-teal-500/5 to-slate-100 dark:from-emerald-500/20 dark:via-teal-500/10 dark:to-slate-900',
    glowColor: 'rgba(16, 185, 129, 0.22)',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    label: 'LOG',
  }
}
