import test from 'node:test'
import assert from 'node:assert/strict'
import jitiFactory from 'jiti'

const jiti = jitiFactory(import.meta.url)
const { newsArticleToStoredPost } = await jiti('../server/utils/rust-article.ts')

const article = {
  id: '1',
  source: 'hacker-news',
  url: 'https://example.com/story',
  canonical_url: 'https://example.com/story',
  title: 'Rust article',
  description: 'A summary',
  content_html: '<article>Body</article>',
  fetched_at: '2026-12-30T00:00:00.000Z',
  tags: ['rust'],
  slug: 'rust-article',
  content_complete: true,
}

test('converts a complete Rust article to the existing post shape', () => {
  const post = newsArticleToStoredPost(article)
  assert.equal(post.slug, 'rust-article')
  assert.match(post.content, /Read original article/)
  assert.match(post.content, /<article>Body<\/article>/)
})

test('does not serve incomplete Rust content', () => {
  assert.equal(newsArticleToStoredPost({ ...article, content_html: '', content_complete: false }), null)
})
