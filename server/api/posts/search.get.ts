import { fetchNotionListing } from '../../utils/notion-listing'
import { getPostListing, setPostListing, type PostSummary } from '../../utils/post-store'
import { searchPosts, type PostSearchSort } from '../../utils/posts-search'

const LISTING_TTL_SECONDS = 300

async function localFallback(): Promise<PostSummary[]> {
  const { articles } = await import('../../data/articlesData')
  return articles
    .filter(article => article.published)
    .map(article => ({
      slug: article.slug as string,
      title: article.title as string,
      description: (article.excerpt ?? '') as string,
      created_at: new Date(article.createdAt as string).toISOString(),
      tags: (article.tags ?? []) as string[],
      thumbnail: article.featuredImage ? [{ url: article.featuredImage as string }] : null,
    }))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
}

async function getListing(): Promise<PostSummary[]> {
  const cached = await getPostListing()
  if (cached) return cached

  const config = useRuntimeConfig()
  let listing: PostSummary[] = []
  if (config.notionToken && config.public.notionTableId) {
    listing = await fetchNotionListing(config.notionToken, config.public.notionTableId)
  }

  if (listing.length > 0) {
    await setPostListing(listing, LISTING_TTL_SECONDS)
    return listing
  }

  return localFallback()
}

export default defineEventHandler(async (event) => {
  setResponseHeaders(event, {
    'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
    'netlify-cdn-cache-control': 'public, durable, s-maxage=60, stale-while-revalidate=300',
  })

  const query = getQuery(event)
  const rawPage = Number.parseInt(String(query.page ?? '1'), 10)
  const rawLimit = Number.parseInt(String(query.limit ?? '12'), 10)
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 12
  const q = String(query.q ?? '').slice(0, 100)
  const tag = String(query.tag ?? '').slice(0, 80)
  const requestedSort = String(query.sort ?? 'newest')
  const sort: PostSearchSort = requestedSort === 'oldest' || requestedSort === 'score'
    ? requestedSort
    : 'newest'

  return searchPosts(await getListing(), { q, tag, sort, page, limit })
})
