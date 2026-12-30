import type { StoredPost } from './post-store'
import type { NewsArticle } from './news-store'
import { buildSafeSourceLink, isSafeRemoteUrl } from './content-security'

export function newsArticleToStoredPost(article: NewsArticle): StoredPost | null {
  if (!article.content_html || article.content_complete === false) return null

  const sourceUrl = isSafeRemoteUrl(article.canonical_url) ? article.canonical_url : article.url
  return {
    slug: article.slug,
    title: article.title,
    content: buildSafeSourceLink(sourceUrl) + article.content_html,
    thumbnail: article.thumbnail ?? '',
    excerpt: article.description,
    created_at: new Date(article.published_at ?? article.fetched_at).toISOString(),
    tags: article.tags,
    content_hash: article.content_hash,
  }
}
