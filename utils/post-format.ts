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
      ? 'DEV.to'
      : 'Post'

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
  const neutral = {
    bgClass: 'bg-surface-sunken',
    glowColor: 'transparent',
    badgeClass: 'bg-surface-sunken text-ink-secondary border-line',
  }
  if (tags.includes('hacker-news')) return { ...neutral, label: 'HN' }
  if (tags.includes('ai')) return { ...neutral, label: 'AI' }
  if (tags.includes('javascript') || tags.includes('typescript')) return { ...neutral, label: 'JS' }
  return { ...neutral, label: 'LOG' }
}
