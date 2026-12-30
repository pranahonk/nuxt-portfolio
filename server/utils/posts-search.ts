import type { PostSummary } from './post-store'

export type PostSearchSort = 'newest' | 'oldest' | 'score'

export interface PostSearchOptions {
  q?: string
  tag?: string
  sort?: PostSearchSort
  page: number
  limit: number
}

export function parsePostSearchQuery(query: Record<string, unknown>): PostSearchOptions {
  const rawPage = Number.parseInt(String(query.page ?? '1'), 10)
  const rawLimit = Number.parseInt(String(query.limit ?? '12'), 10)
  return {
    q: String(query.q ?? '').slice(0, 100),
    tag: String(query.tag ?? '').slice(0, 80),
    sort: query.sort === 'oldest' || query.sort === 'score' ? query.sort : 'newest',
    page: Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1,
    limit: Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 12,
  }
}

function scoreOf(post: PostSummary): number {
  const match = post.description.match(/HN score:\s*(\d+)/i)
  return match ? Number(match[1]) : -1
}

export function searchPosts(
  posts: PostSummary[],
  { q = '', tag = '', sort = 'newest', page, limit }: PostSearchOptions,
): { posts: PostSummary[]; total: number; hasMore: boolean } {
  const needle = q.trim().toLowerCase()
  const wantedTag = tag.trim().toLowerCase()
  let matches = posts.filter((post) => {
    if (wantedTag && !(post.tags || []).some(value => value.toLowerCase() === wantedTag)) return false
    if (!needle) return true

    return [post.title, post.description, post.slug, ...(post.tags || [])]
      .join(' ')
      .toLowerCase()
      .includes(needle)
  })

  if (sort === 'oldest') {
    matches = [...matches].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
  } else if (sort === 'score') {
    matches = [...matches].sort((a, b) => {
      const scoreDelta = scoreOf(b) - scoreOf(a)
      return scoreDelta || Date.parse(b.created_at) - Date.parse(a.created_at)
    })
  } else {
    matches = [...matches].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  }

  const start = (page - 1) * limit
  return {
    posts: matches.slice(start, start + limit),
    total: matches.length,
    hasMore: start + limit < matches.length,
  }
}
