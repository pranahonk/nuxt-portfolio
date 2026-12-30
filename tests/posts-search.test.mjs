import test from 'node:test'
import assert from 'node:assert/strict'
import jitiFactory from 'jiti'

const jiti = jitiFactory(import.meta.url)
const { searchPosts } = await jiti('../server/utils/posts-search.ts')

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
