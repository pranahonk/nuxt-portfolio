import { generateSlug } from '../../utils/slug'
import { isSafeRemoteUrl, sanitizeRemoteHtml } from '../../utils/content-security'
import { upsertNewsArticles, type NewsArticle } from '../../utils/news-store'

const MAX_ARTICLES = 100

function assertAuth(event: Parameters<typeof getHeader>[0], secret: string) {
  const header = getHeader(event, 'authorization') ?? ''
  if (!secret || header !== `Bearer ${secret}`) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
}

function validateArticle(value: unknown): NewsArticle {
  if (!value || typeof value !== 'object') {
    throw createError({ statusCode: 400, statusMessage: 'Each article must be an object' })
  }

  const article = value as Record<string, unknown>
  const requiredStrings = ['id', 'source', 'url', 'canonical_url', 'title', 'fetched_at']
  for (const field of requiredStrings) {
    if (typeof article[field] !== 'string' || !article[field]) {
      throw createError({ statusCode: 400, statusMessage: `Article field ${field} is required` })
    }
  }

  if (!isSafeRemoteUrl(article.url as string) || !isSafeRemoteUrl(article.canonical_url as string)) {
    throw createError({ statusCode: 400, statusMessage: 'Article URLs must be safe HTTPS URLs' })
  }

  if (Number.isNaN(Date.parse(article.fetched_at as string))) {
    throw createError({ statusCode: 400, statusMessage: 'Article fetched_at must be a valid timestamp' })
  }
  if (typeof article.published_at === 'string' && Number.isNaN(Date.parse(article.published_at))) {
    throw createError({ statusCode: 400, statusMessage: 'Article published_at must be a valid timestamp' })
  }

  const tags = Array.isArray(article.tags)
    ? article.tags.filter((tag): tag is string => typeof tag === 'string').slice(0, 20)
    : []

  return {
    id: article.id as string,
    source: article.source as string,
    source_id: typeof article.source_id === 'string' ? article.source_id : undefined,
    url: article.url as string,
    canonical_url: article.canonical_url as string,
    title: (article.title as string).slice(0, 500),
    description: typeof article.description === 'string' ? article.description.slice(0, 4000) : '',
    content_html: typeof article.content_html === 'string'
      ? sanitizeRemoteHtml(article.content_html.slice(0, 500_000), article.canonical_url as string)
      : '',
    author: typeof article.author === 'string' ? article.author.slice(0, 300) : undefined,
    published_at: typeof article.published_at === 'string' ? article.published_at : undefined,
    fetched_at: article.fetched_at as string,
    tags,
    thumbnail: typeof article.thumbnail === 'string' && isSafeRemoteUrl(article.thumbnail)
      ? article.thumbnail
      : undefined,
    slug: typeof article.slug === 'string' && article.slug
      ? generateSlug(article.slug)
      : generateSlug(article.title as string),
    content_complete: typeof article.content_complete === 'boolean'
      ? article.content_complete && Boolean(article.content_html)
      : Boolean(article.content_html),
    content_hash: typeof article.content_hash === 'string' ? article.content_hash.slice(0, 128) : undefined,
  }
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  assertAuth(event, config.cronSecret ?? '')

  const body = await readBody<unknown>(event)
  const rawArticles = Array.isArray(body) ? body : (body as { articles?: unknown[] } | null)?.articles
  if (!Array.isArray(rawArticles) || rawArticles.length > MAX_ARTICLES) {
    throw createError({ statusCode: 400, statusMessage: `Expected 1-${MAX_ARTICLES} articles` })
  }

  const articles = rawArticles.map(validateArticle)
  const added = await upsertNewsArticles(articles)
  return { added, received: articles.length, skipped: articles.length - added }
})
