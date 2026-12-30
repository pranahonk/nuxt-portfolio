import { getStore } from '@netlify/blobs'

export interface NewsArticle {
  id: string
  source: string
  source_id?: string
  url: string
  canonical_url: string
  title: string
  description: string
  content_html: string
  author?: string
  published_at?: string
  fetched_at: string
  tags: string[]
  thumbnail?: string
  slug: string
  content_complete?: boolean
  content_hash?: string
}

const STORE_NAME = 'news'
const INDEX_KEY = 'articles:index'

function openStore() {
  return getStore({ name: STORE_NAME, consistency: 'strong' })
}

export async function upsertNewsArticles(articles: NewsArticle[]): Promise<number> {
  if (articles.length === 0) return 0

  const store = openStore()
  const current = await getNewsArticles()
  const byCanonicalUrl = new Map(current.map(article => [article.canonical_url, article]))

  for (const article of articles) {
    const existing = byCanonicalUrl.get(article.canonical_url)
    if (existing?.content_html && !article.content_html) continue
    byCanonicalUrl.set(article.canonical_url, article)
  }

  const next = [...byCanonicalUrl.values()].sort(
    (a, b) => Date.parse(b.published_at ?? b.fetched_at) - Date.parse(a.published_at ?? a.fetched_at)
  )
  await store.set(INDEX_KEY, JSON.stringify(next))
  return articles.filter(article => !current.some(existing => existing.canonical_url === article.canonical_url)).length
}

export async function getNewsArticles(): Promise<NewsArticle[]> {
  try {
    const raw = await openStore().get(INDEX_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed as NewsArticle[] : []
  } catch {
    return []
  }
}

export async function getNewsArticle(slug: string): Promise<NewsArticle | null> {
  const articles = await getNewsArticles()
  return articles.find(article => article.slug === slug) ?? null
}
