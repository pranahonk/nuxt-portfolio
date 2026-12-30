import test from 'node:test'
import assert from 'node:assert/strict'
import jitiFactory from 'jiti'

const jiti = jitiFactory(import.meta.url)
const { parsePostSearchQuery, searchPosts } = await jiti('../server/utils/posts-search.ts')

const posts = [
  {
    slug: 'rust-hn',
    title: 'Rust for web services',
    description: 'HN score: 90 · by writer',
    created_at: '2026-12-30T00:00:00.000Z',
    tags: ['rust', 'hacker-news'],
    thumbnail: null,
  },
  {
    slug: 'javascript-basics',
    title: 'JavaScript basics',
    description: 'A practical guide',
    created_at: '2026-12-20T00:00:00.000Z',
    tags: ['javascript'],
    thumbnail: null,
  },
]

test('searches titles, descriptions, slugs, and tags with pagination', () => {
  const result = searchPosts(posts, { q: 'rust', page: 1, limit: 12 })
  assert.equal(result.total, 1)
  assert.equal(result.posts[0].slug, 'rust-hn')
  assert.equal(result.hasMore, false)
})

test('filters by tag and sorts by score', () => {
  const result = searchPosts(posts, { tag: 'HACKER-NEWS', sort: 'score', page: 1, limit: 12 })
  assert.deepEqual(result.posts.map(post => post.slug), ['rust-hn'])
})

test('supports oldest-first pagination', () => {
  const result = searchPosts(posts, { sort: 'oldest', page: 1, limit: 1 })
  assert.equal(result.posts[0].slug, 'javascript-basics')
  assert.equal(result.hasMore, true)
})

test('returns an empty page when no posts match', () => {
  const result = searchPosts(posts, { q: 'does-not-exist', page: 1, limit: 12 })
  assert.deepEqual(result.posts, [])
  assert.equal(result.total, 0)
  assert.equal(result.hasMore, false)
})

test('normalizes invalid search parameters to safe defaults', () => {
  assert.deepEqual(parsePostSearchQuery({ page: 'nope', limit: '0', sort: 'random' }), {
    q: '', tag: '', sort: 'newest', page: 1, limit: 12,
  })
})
