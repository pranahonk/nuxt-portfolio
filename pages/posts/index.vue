<script setup lang="ts">
import {
  formatRelativeDate,
  formatTagLabel,
  parsePostMeta,
  type PostSummary,
} from '~/utils/post-format'
import {
  captureFlipSnapshot,
  playFlipLayout,
  usePrefersReducedMotion,
} from '~/composables/useMotion'

defineOptions({ name: 'posts-index' })

interface PostsResponse {
  posts: PostSummary[]
  total: number | null
  hasMore: boolean
}

const PAGE_SIZE = 12
const STORAGE_BOOKMARKS_KEY = 'pwijaya:posts:bookmarks'
const STORAGE_VIEW_KEY = 'pwijaya:posts:view'

const reducedMotion = usePrefersReducedMotion()

useSeoMeta({
  title: 'Posts | Prana Wijaya',
  description: 'Engineering notes, JavaScript deep dives, AI research, and curated technical reading by Prana Apsara Wijaya.',
  ogTitle: 'Posts | Prana Wijaya',
  ogDescription: 'Engineering notes, JavaScript deep dives, AI research, and curated technical reading.',
  ogType: 'website',
  ogUrl: 'https://www.pwijaya.com/posts',
  twitterCard: 'summary_large_image',
})

useHead({
  link: [
    { rel: 'canonical', href: 'https://www.pwijaya.com/posts' },
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
    {
      rel: 'stylesheet',
      href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap',
    },
  ],
})

const {
  data: initialData,
  error: initialError,
  refresh: refreshInitial,
} = await useFetch<PostsResponse>(`/api/posts?page=1&limit=${PAGE_SIZE}`, {
  key: 'posts-index-initial',
})

const page = ref(1)
const posts = ref<PostSummary[]>(initialData.value?.posts ?? [])
const total = ref<number | null>(initialData.value?.total ?? null)
const hasMore = ref(initialData.value?.hasMore ?? false)
const isLoadingMore = ref(false)
const loadMoreError = ref(false)
const remoteSearch = ref<PostsResponse | null>(null)
const remoteSearchFailed = ref(false)
let searchRequestId = 0

const searchQuery = ref('')
const activeTag = ref<string>('all')
const sortMode = ref<'newest' | 'oldest' | 'score'>('newest')
const viewMode = ref<'grid' | 'list'>('grid')
const bookmarkedSlugs = ref<string[]>([])
const keyboardIndex = ref<number>(-1)
const nowMs = useState<number>('posts-now-ms', () => Date.now())

const readerPost = ref<PostSummary | null>(null)
const readerSourceRect = ref<DOMRect | null>(null)

function handleOpenLayer(payload: { post: PostSummary; rect: DOMRect | null }) {
  readerSourceRect.value = payload.rect
  readerPost.value = payload.post
}

function handleReaderClose() {
  readerPost.value = null
}

function handleReaderClosed() {
  readerSourceRect.value = null
}

const sortMenuOpen = ref(false)
const sortMenuEl = ref<HTMLElement | null>(null)
const sortOptions: Array<{ value: 'newest' | 'score' | 'oldest'; label: string; hint: string }> = [
  { value: 'newest', label: 'Newest first', hint: 'Latest published' },
  { value: 'score', label: 'Top HN score', hint: 'Highest points' },
  { value: 'oldest', label: 'Oldest first', hint: 'Archive order' },
]
const activeSortLabel = computed(() =>
  sortOptions.find(o => o.value === sortMode.value)?.label ?? 'Newest first'
)

const feedRootEl = ref<HTMLElement | null>(null)
const searchInputEl = ref<HTMLInputElement | null>(null)
const sentinel = ref<HTMLElement | null>(null)
const tabListEl = ref<HTMLElement | null>(null)
const pillStyle = ref<{ transform: string; width: string; opacity: number }>({
  transform: 'translateX(0px)',
  width: '0px',
  opacity: 0,
})

function runWithFlip(mutate: () => void) {
  if (!import.meta.client || reducedMotion.value || !feedRootEl.value) {
    mutate()
    return
  }
  const snapshot = captureFlipSnapshot(feedRootEl.value)
  mutate()
  nextTick(() => {
    playFlipLayout(feedRootEl.value, snapshot, {
      duration: 300,
      staggerMs: 16,
      reduced: reducedMotion.value,
    })
  })
}

function selectSort(value: 'newest' | 'score' | 'oldest') {
  sortMenuOpen.value = false
  if (sortMode.value === value) return
  runWithFlip(() => {
    sortMode.value = value
    keyboardIndex.value = -1
  })
}

function setViewMode(mode: 'grid' | 'list') {
  if (viewMode.value === mode) return
  runWithFlip(() => {
    viewMode.value = mode
  })
}

function handleClickOutside(event: MouseEvent) {
  if (!sortMenuOpen.value || !sortMenuEl.value) return
  if (!sortMenuEl.value.contains(event.target as Node)) {
    sortMenuOpen.value = false
  }
}

const toastMessage = ref<string | null>(null)
let toastTimer: number | null = null
function showToast(msg: string) {
  toastMessage.value = msg
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => { toastMessage.value = null }, 2200)
}

watch(initialData, (val) => {
  if (val && posts.value.length === 0) {
    posts.value = val.posts
    total.value = val.total
    hasMore.value = val.hasMore
  }
})

onMounted(() => {
  nowMs.value = Date.now()
  try {
    const saved = localStorage.getItem(STORAGE_BOOKMARKS_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed)) bookmarkedSlugs.value = parsed.filter(s => typeof s === 'string')
    }
    const savedView = localStorage.getItem(STORAGE_VIEW_KEY)
    if (savedView === 'grid' || savedView === 'list') viewMode.value = savedView
  } catch { /* ignore storage errors */ }

  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('click', handleClickOutside)
  window.addEventListener('resize', updatePillPosition, { passive: true })
  nextTick(() => updatePillPosition())
})

onBeforeUnmount(() => {
  if (!import.meta.client) return
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('click', handleClickOutside)
  window.removeEventListener('resize', updatePillPosition)
  if (toastTimer) window.clearTimeout(toastTimer)
})

watch(viewMode, (mode) => {
  if (!import.meta.client) return
  try { localStorage.setItem(STORAGE_VIEW_KEY, mode) } catch { /* noop */ }
})

function toggleBookmark(slug: string) {
  const idx = bookmarkedSlugs.value.indexOf(slug)
  if (idx >= 0) {
    runWithFlip(() => {
      bookmarkedSlugs.value = bookmarkedSlugs.value.filter(s => s !== slug)
    })
    showToast('Removed from saved')
  } else {
    bookmarkedSlugs.value = [slug, ...bookmarkedSlugs.value]
    showToast('Saved for later')
  }
  if (import.meta.client) {
    try { localStorage.setItem(STORAGE_BOOKMARKS_KEY, JSON.stringify(bookmarkedSlugs.value)) } catch { /* noop */ }
  }
}

const bookmarkSet = computed(() => new Set(bookmarkedSlugs.value))

const tagOptions = computed(() => {
  const counts = new Map<string, number>()
  for (const post of posts.value) {
    for (const tag of post.tags || []) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  const sorted = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([key, count]) => ({
      key,
      label: formatTagLabel(key),
      count,
    }))

  return [
    { key: 'all', label: 'All', count: posts.value.length },
    ...sorted,
    ...(bookmarkedSlugs.value.length > 0
      ? [{ key: 'saved', label: 'Saved', count: bookmarkedSlugs.value.length }]
      : []),
  ]
})

function updatePillPosition() {
  if (!import.meta.client || !tabListEl.value) return
  const activeBtn = tabListEl.value.querySelector<HTMLElement>(`[data-tab-key="${activeTag.value}"]`)
  if (!activeBtn) {
    pillStyle.value = { transform: 'translateX(0px)', width: '0px', opacity: 0 }
    return
  }
  pillStyle.value = {
    transform: `translateX(${activeBtn.offsetLeft}px)`,
    width: `${activeBtn.offsetWidth}px`,
    opacity: 1,
  }
}

watch([activeTag, tagOptions], () => {
  nextTick(() => updatePillPosition())
})

function selectTag(tag: string) {
  const next = activeTag.value === tag && tag !== 'all' ? 'all' : tag
  if (next === activeTag.value) return
  runWithFlip(() => {
    activeTag.value = next
    keyboardIndex.value = -1
  })
  nextTick(() => {
    const activeBtn = tabListEl.value?.querySelector<HTMLElement>(`[data-tab-key="${activeTag.value}"]`)
    activeBtn?.scrollIntoView({ behavior: reducedMotion.value ? 'auto' : 'smooth', inline: 'center', block: 'nearest' })
  })
}

const filteredPosts = computed(() => {
  if (remoteSearch.value && !remoteSearchFailed.value) return remoteSearch.value.posts

  const q = searchQuery.value.trim().toLowerCase()
  let list = posts.value.filter((post) => {
    if (activeTag.value === 'saved') {
      if (!bookmarkSet.value.has(post.slug)) return false
    } else if (activeTag.value !== 'all') {
      if (!(post.tags || []).includes(activeTag.value)) return false
    }
    if (!q) return true
    const haystack = [
      post.title,
      post.description,
      post.slug,
      ...(post.tags || []),
    ].join(' ').toLowerCase()
    return haystack.includes(q)
  })

  if (sortMode.value === 'oldest') {
    list = [...list].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  } else if (sortMode.value === 'score') {
    list = [...list].sort((a, b) => {
      const sa = parsePostMeta(a).score ?? -1
      const sb = parsePostMeta(b).score ?? -1
      if (sb !== sa) return sb - sa
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
  }
  return list
})

const hasActiveFilter = computed(() =>
  Boolean(searchQuery.value.trim()) || activeTag.value !== 'all' || sortMode.value !== 'newest'
)

const showFeatured = computed(() =>
  !hasActiveFilter.value && viewMode.value === 'grid' && filteredPosts.value.length > 0
)

const featuredPost = computed(() => showFeatured.value ? filteredPosts.value[0] : null)
const remainingPosts = computed(() => showFeatured.value ? filteredPosts.value.slice(1) : filteredPosts.value)

const hasRemoteSearch = computed(() =>
  Boolean(searchQuery.value.trim()) || (activeTag.value !== 'all' && activeTag.value !== 'saved') || sortMode.value !== 'newest',
)

async function searchServer() {
  if (!hasRemoteSearch.value) {
    remoteSearch.value = null
    remoteSearchFailed.value = false
    page.value = 1
    hasMore.value = initialData.value?.hasMore ?? false
    return
  }

  const requestId = ++searchRequestId
  remoteSearchFailed.value = false
  remoteSearch.value = null
  try {
    const params = new URLSearchParams({
      q: searchQuery.value.trim(),
      tag: activeTag.value === 'all' || activeTag.value === 'saved' ? '' : activeTag.value,
      sort: sortMode.value,
      page: '1',
      limit: String(PAGE_SIZE),
    })
    const result = await $fetch<PostsResponse>(`/api/posts/search?${params}`)
    if (requestId !== searchRequestId) return
    remoteSearch.value = result
    page.value = 1
    total.value = result.total
    hasMore.value = result.hasMore
  } catch {
    if (requestId === searchRequestId) remoteSearchFailed.value = true
  }
}

watch([searchQuery, activeTag, sortMode], searchServer)

const latestPostAge = computed(() => {
  if (!posts.value.length) return null
  const latest = posts.value[0].created_at
  const ts = new Date(latest).getTime()
  const hours = Number.isNaN(ts) ? 999 : (nowMs.value - ts) / 3_600_000
  return {
    relative: formatRelativeDate(latest, nowMs.value),
    stale: hours > 48,
    iso: latest,
  }
})

function resetFilters() {
  runWithFlip(() => {
    searchQuery.value = ''
    activeTag.value = 'all'
    sortMode.value = 'newest'
    keyboardIndex.value = -1
  })
}

function clearSearch() {
  runWithFlip(() => {
    searchQuery.value = ''
  })
  searchInputEl.value?.focus()
}

async function loadMore() {
  if (isLoadingMore.value || !hasMore.value) return
  isLoadingMore.value = true
  loadMoreError.value = false
  const nextPage = page.value + 1
  try {
    const endpoint = hasRemoteSearch.value ? '/api/posts/search' : '/api/posts'
    const params = new URLSearchParams({ page: String(nextPage), limit: String(PAGE_SIZE) })
    if (hasRemoteSearch.value) {
      params.set('q', searchQuery.value.trim())
      params.set('tag', activeTag.value === 'all' || activeTag.value === 'saved' ? '' : activeTag.value)
      params.set('sort', sortMode.value)
    }
    const res = await $fetch<PostsResponse>(`${endpoint}?${params}`)
    if (hasRemoteSearch.value) {
      remoteSearch.value = {
        ...res,
        posts: [...(remoteSearch.value?.posts ?? []), ...res.posts],
      }
      page.value = nextPage
      total.value = res.total
      hasMore.value = res.hasMore
      return
    }
    const existing = new Set(posts.value.map(p => p.slug))
    const uniqueNew = res.posts.filter(p => !existing.has(p.slug))
    posts.value = [...posts.value, ...uniqueNew]
    page.value = nextPage
    if (res.total !== null) total.value = res.total
    hasMore.value = res.hasMore
  } catch {
    loadMoreError.value = true
  } finally {
    isLoadingMore.value = false
  }
}

let hasActivatedOnce = false
onActivated(async () => {
  if (!hasActivatedOnce) {
    hasActivatedOnce = true
    if (posts.value.length > 0) return
  }
  try {
    const res = await $fetch<PostsResponse>(`/api/posts?page=1&limit=${PAGE_SIZE}`)
    const known = new Set(posts.value.map(p => p.slug))
    const fresh = res.posts.filter(p => !known.has(p.slug))
    if (fresh.length) {
      runWithFlip(() => {
        posts.value = [...fresh, ...posts.value]
      })
      showToast(`${fresh.length} new ${fresh.length === 1 ? 'post' : 'posts'} loaded`)
    }
    if (res.total !== null) total.value = res.total
    if (posts.value.length <= PAGE_SIZE) hasMore.value = res.hasMore
  } catch { /* keep cached list */ }
})

useIntersectionObserver(
  sentinel,
  ([entry]) => {
    if (entry?.isIntersecting && hasMore.value && !isLoadingMore.value) {
      loadMore()
    }
  },
  { rootMargin: '260px 0px', threshold: 0 },
)

function handleKeydown(event: KeyboardEvent) {
  if (readerPost.value) return

  const target = event.target as HTMLElement | null
  const isTyping = target && (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  )

  if (event.key === '/' && !isTyping && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault()
    searchInputEl.value?.focus()
    return
  }

  if ((event.key === 'k' || event.key === 'K') && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    searchInputEl.value?.focus()
    return
  }

  if (event.key === 'Escape') {
    if (sortMenuOpen.value) {
      sortMenuOpen.value = false
    } else if (target === searchInputEl.value) {
      if (searchQuery.value) {
        runWithFlip(() => { searchQuery.value = '' })
      } else {
        searchInputEl.value?.blur()
      }
    } else if (keyboardIndex.value >= 0) {
      keyboardIndex.value = -1
    }
    return
  }

  if (isTyping || event.metaKey || event.ctrlKey || event.altKey) return

  if (event.key === 'v' || event.key === 'V') {
    const nextView = viewMode.value === 'grid' ? 'list' : 'grid'
    setViewMode(nextView)
    showToast(`Switched to ${nextView} view`)
    return
  }

  const totalVisible = filteredPosts.value.length
  if (!totalVisible) return

  if (event.key === 'j' || event.key === 'ArrowDown') {
    if (keyboardIndex.value === -1 && event.key === 'ArrowDown') return
    event.preventDefault()
    keyboardIndex.value = Math.min(totalVisible - 1, keyboardIndex.value + 1)
    scrollToActiveCard()
  } else if (event.key === 'k' || event.key === 'ArrowUp') {
    if (keyboardIndex.value <= 0) return
    event.preventDefault()
    keyboardIndex.value = Math.max(0, keyboardIndex.value - 1)
    scrollToActiveCard()
  } else if (event.key === 'Enter' && keyboardIndex.value >= 0) {
    const activePost = filteredPosts.value[keyboardIndex.value]
    if (activePost) {
      const el = document.querySelector<HTMLElement>(`[data-card-slug="${CSS.escape(activePost.slug)}"]`)
      handleOpenLayer({ post: activePost, rect: el?.getBoundingClientRect() ?? null })
    }
  }
}

function scrollToActiveCard() {
  const activePost = filteredPosts.value[keyboardIndex.value]
  if (!activePost || !import.meta.client) return
  nextTick(() => {
    const el = document.querySelector<HTMLElement>(`[data-post-slug="${CSS.escape(activePost.slug)}"]`)
    el?.scrollIntoView({ behavior: reducedMotion.value ? 'auto' : 'smooth', block: 'center' })
  })
}

async function retryInitial() {
  await refreshInitial()
  if (initialData.value) {
    posts.value = initialData.value.posts
    total.value = initialData.value.total
    hasMore.value = initialData.value.hasMore
  }
}
</script>

<template>
  <div class="min-h-[75vh] pb-20">
    <div class="ds-container pt-8 sm:pt-12">
      <!-- Masthead -->
      <header class="mb-8">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-3 ds-reveal" style="--stagger: 0ms">
          <div class="inline-flex items-center gap-2 type-meta">
            <span
              :class="[
                'h-2 w-2 rounded-full',
                latestPostAge?.stale ? 'bg-warning' : 'bg-success',
              ]"
              aria-hidden="true"
            />
            <span v-if="latestPostAge">
              Latest post · <time :datetime="latestPostAge.iso" class="text-ink">{{ latestPostAge.relative }}</time>
            </span>
            <span v-else>Archive</span>
          </div>

          <div class="hidden sm:flex items-center gap-2 type-meta">
            <PostsRollingNumber :value="total ?? posts.length" :suffix="total !== null ? ' indexed' : '+ indexed'" />
            <span aria-hidden="true">·</span>
            <span><kbd class="kbd-cap">/</kbd> search</span>
            <span><kbd class="kbd-cap">V</kbd> view</span>
          </div>
        </div>

        <h1 class="ds-reveal type-h1" style="--stagger: 40ms">
          Writing &amp; posts
        </h1>
        <p class="ds-reveal mt-2 type-lead max-w-2xl" style="--stagger: 80ms">
          Engineering notes, JavaScript deep dives, AI research, and curated reads
        </p>
      </header>

      <!-- Sticky filter bar seated cleanly below the h-16 Header -->
      <section
        aria-label="Filter and search posts"
        class="sticky top-16 z-30 mb-8 rounded-xl border border-line bg-canvas/95 backdrop-blur-sm p-3"
      >
        <div class="flex flex-col lg:flex-row lg:items-center gap-3">
          <!-- Search input -->
          <div class="relative flex-1 min-w-0">
            <svg
              class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref="searchInputEl"
              v-model="searchQuery"
              type="search"
              placeholder="Search"
              aria-label="Search blog posts"
              class="w-full h-10 pl-9 pr-10 rounded-lg border border-line bg-surface text-sm text-ink placeholder-ink-muted focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-[border-color] duration-150 ease-out"
            />
            <div class="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center w-6 h-6">
              <button
                v-if="searchQuery"
                type="button"
                aria-label="Clear search"
                class="h-6 w-6 rounded-md inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-sunken transition-colors duration-150 ease-out cursor-pointer"
                @click="clearSearch"
              >
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
              <kbd
                v-else
                class="hidden sm:inline-flex items-center justify-center kbd-cap pointer-events-none"
              >
                /
              </kbd>
            </div>
          </div>

          <!-- Sort + View Controls -->
          <div class="flex items-center justify-between lg:justify-end gap-2 shrink-0">
            <div ref="sortMenuEl" class="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                :aria-expanded="sortMenuOpen"
                aria-label="Sort posts"
                class="h-10 inline-flex items-center justify-between gap-2 rounded-lg border border-line bg-surface hover:border-line-strong px-3 text-xs font-mono text-ink cursor-pointer transition-colors duration-150 ease-out whitespace-nowrap"
                @click="sortMenuOpen = !sortMenuOpen"
              >
                <span>{{ activeSortLabel }}</span>
                <svg
                  :class="['w-4 h-4 text-ink-muted transition-transform duration-150 ease-out', sortMenuOpen ? 'rotate-180' : '']"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              <Transition name="popover">
                <ul
                  v-if="sortMenuOpen"
                  role="listbox"
                  aria-label="Sort order"
                  class="absolute left-0 lg:left-auto lg:right-0 mt-2 w-48 rounded-lg border border-line-strong bg-surface shadow-dock dark:shadow-none p-1 z-40"
                >
                  <li v-for="option in sortOptions" :key="option.value" role="option" :aria-selected="sortMode === option.value">
                    <button
                      type="button"
                      :class="[
                        'w-full flex items-center justify-between gap-2 rounded-md px-3 py-2 text-left transition-colors duration-150 ease-out cursor-pointer',
                        sortMode === option.value
                          ? 'bg-surface-sunken text-ink'
                          : 'text-ink-secondary hover:bg-surface-sunken/70 hover:text-ink',
                      ]"
                      @click="selectSort(option.value)"
                    >
                      <span class="flex flex-col">
                        <span class="text-xs font-mono font-medium leading-tight">{{ option.label }}</span>
                        <span class="text-[11px] text-ink-muted mt-0.5">{{ option.hint }}</span>
                      </span>
                      <svg
                        v-if="sortMode === option.value"
                        class="w-4 h-4 shrink-0 text-accent"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </button>
                  </li>
                </ul>
              </Transition>
            </div>

            <!-- View toggle -->
            <div
              role="group"
              aria-label="Layout view"
              class="relative inline-grid grid-cols-2 h-10 p-1 rounded-lg border border-line bg-surface-sunken"
            >
              <span
                class="thumb-ease pointer-events-none absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-md bg-surface border border-line"
                :style="{ transform: viewMode === 'grid' ? 'translateX(4px)' : 'translateX(calc(100% + 4px))' }"
                aria-hidden="true"
              />
              <button
                type="button"
                aria-label="Grid view"
                :aria-pressed="viewMode === 'grid'"
                :class="[
                  'relative z-10 w-9 h-full rounded-md inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer',
                  viewMode === 'grid' ? 'text-ink' : 'text-ink-muted hover:text-ink',
                ]"
                @click="setViewMode('grid')"
              >
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
              </button>
              <button
                type="button"
                aria-label="Compact list view"
                :aria-pressed="viewMode === 'list'"
                :class="[
                  'relative z-10 w-9 h-full rounded-md inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer',
                  viewMode === 'list' ? 'text-ink' : 'text-ink-muted hover:text-ink',
                ]"
                @click="setViewMode('list')"
              >
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="8" y1="6" x2="21" y2="6" />
                  <line x1="8" y1="12" x2="21" y2="12" />
                  <line x1="8" y1="18" x2="21" y2="18" />
                  <line x1="3" y1="6" x2="3.01" y2="6" />
                  <line x1="3" y1="12" x2="3.01" y2="12" />
                  <line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <!-- Topic tabs -->
        <div class="mt-3 pt-3 border-t border-line flex items-center justify-between gap-3">
          <div class="relative overflow-x-auto no-scrollbar -mx-1 px-1 flex-1">
            <div ref="tabListEl" role="tablist" aria-label="Filter by topic" class="relative inline-flex items-center gap-1 min-w-max">
              <span
                class="pill-indicator pointer-events-none absolute top-0 bottom-0 left-0 rounded-md bg-ink"
                :style="{
                  transform: pillStyle.transform,
                  width: pillStyle.width,
                  opacity: pillStyle.opacity,
                }"
                aria-hidden="true"
              />
              <button
                v-for="tab in tagOptions"
                :key="tab.key"
                type="button"
                role="tab"
                :data-tab-key="tab.key"
                :aria-selected="activeTag === tab.key"
                :class="[
                  'relative z-10 inline-flex items-center gap-1.5 px-3 h-8 rounded-md text-xs font-medium whitespace-nowrap transition-colors duration-150 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  activeTag === tab.key
                    ? [
                        'text-canvas',
                        pillStyle.opacity === 0 ? 'bg-ink' : '',
                      ]
                    : 'text-ink-secondary hover:text-ink',
                ]"
                @click="selectTag(tab.key)"
              >
                <svg
                  v-if="tab.key === 'saved'"
                  class="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
                <span>{{ tab.label }}</span>
                <span
                  :class="[
                    'font-mono text-[11px] tabular-nums',
                    activeTag === tab.key ? 'text-canvas/75' : 'text-ink-muted',
                  ]"
                >
                  <PostsRollingNumber :value="tab.count" />
                </span>
              </button>
            </div>
          </div>

          <button
            v-if="hasActiveFilter"
            type="button"
            class="shrink-0 text-xs font-mono text-accent hover:underline cursor-pointer whitespace-nowrap"
            @click="resetFilters"
          >
            Reset
          </button>
        </div>
      </section>

      <!-- Live filter summary -->
      <div
        v-if="hasActiveFilter && posts.length > 0"
        class="mb-4 flex items-center justify-between type-meta"
        aria-live="polite"
      >
        <span class="inline-flex items-center gap-1.5 flex-wrap">
          <span>Showing</span>
          <strong class="text-ink font-medium">
            <PostsRollingNumber :value="filteredPosts.length" />
          </strong>
          <span>{{ filteredPosts.length === 1 ? 'post' : 'posts' }}</span>
          <template v-if="activeTag !== 'all'">in <strong class="text-ink font-medium">{{ activeTag === 'saved' ? 'Saved' : formatTagLabel(activeTag) }}</strong></template>
          <template v-if="searchQuery.trim()">matching “{{ searchQuery.trim() }}”</template>
        </span>
      </div>

      <!-- Feed container -->
      <div ref="feedRootEl">
        <div
          v-if="initialError && !posts.length"
          class="ds-card p-10 text-center border-danger/40"
        >
          <h2 class="type-h3 text-ink mb-2">Couldn’t load posts</h2>
          <p class="type-body mb-5">Something went wrong while fetching the latest posts.</p>
          <button type="button" class="ds-btn-primary" @click="retryInitial">
            Try again
          </button>
        </div>

        <div
          v-else-if="!posts.length"
          class="ds-card border-dashed p-16 text-center"
        >
          <h2 class="type-h3 mb-2">No posts yet</h2>
          <p class="type-body">New engineering notes and curated reads will appear here.</p>
        </div>

        <div
          v-else-if="!filteredPosts.length"
          class="ds-card border-dashed p-12 text-center"
        >
          <div class="mx-auto mb-4 h-10 w-10 rounded-lg bg-surface-sunken flex items-center justify-center text-ink-muted">
            <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>
          <h2 class="type-h3 mb-2">
            {{ activeTag === 'saved' ? 'No saved posts yet' : 'No matching posts' }}
          </h2>
          <p class="type-body max-w-md mx-auto mb-6">
            {{ activeTag === 'saved'
              ? 'Use the bookmark icon on any card to keep it handy for later.'
              : hasMore
                ? 'No matches in the loaded batch. Clear filters or load older posts.'
                : 'Try a broader keyword or clear the active topic filter.' }}
          </p>
          <div class="flex flex-wrap items-center justify-center gap-3">
            <button type="button" class="ds-btn-primary" @click="resetFilters">
              Reset filters
            </button>
            <button
              v-if="hasMore && activeTag !== 'saved'"
              type="button"
              :disabled="isLoadingMore"
              class="ds-btn-secondary disabled:opacity-50"
              @click="loadMore"
            >
              {{ isLoadingMore ? 'Loading...' : 'Load older posts' }}
            </button>
          </div>
        </div>

        <template v-else>
          <div v-if="featuredPost" class="mb-6">
            <PostsPostCard
              :post="featuredPost"
              variant="featured"
              :index="0"
              :is-bookmarked="bookmarkSet.has(featuredPost.slug)"
              :is-keyboard-active="keyboardIndex === 0"
              :is-expanded="readerPost?.slug === featuredPost.slug"
              :now-ms="nowMs"
              @select-tag="selectTag"
              @toggle-bookmark="toggleBookmark"
              @copied="showToast('Link copied')"
              @open-layer="handleOpenLayer"
            />
          </div>

          <TransitionGroup
            v-if="viewMode === 'grid'"
            tag="div"
            name="post-list"
            class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            <PostsPostCard
              v-for="(post, idx) in remainingPosts"
              :key="post.slug"
              :post="post"
              variant="grid"
              :index="showFeatured ? idx + 1 : idx"
              :is-bookmarked="bookmarkSet.has(post.slug)"
              :is-keyboard-active="keyboardIndex === (showFeatured ? idx + 1 : idx)"
              :is-expanded="readerPost?.slug === post.slug"
              :now-ms="nowMs"
              @select-tag="selectTag"
              @toggle-bookmark="toggleBookmark"
              @copied="showToast('Link copied')"
              @open-layer="handleOpenLayer"
            />
          </TransitionGroup>

          <TransitionGroup
            v-else
            tag="div"
            name="post-list"
            class="flex flex-col gap-3"
          >
            <PostsPostCard
              v-for="(post, idx) in remainingPosts"
              :key="post.slug"
              :post="post"
              variant="list"
              :index="idx"
              :is-bookmarked="bookmarkSet.has(post.slug)"
              :is-keyboard-active="keyboardIndex === idx"
              :is-expanded="readerPost?.slug === post.slug"
              :now-ms="nowMs"
              @select-tag="selectTag"
              @toggle-bookmark="toggleBookmark"
              @copied="showToast('Link copied')"
              @open-layer="handleOpenLayer"
            />
          </TransitionGroup>

          <div
            v-if="isLoadingMore"
            :class="viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6' : 'flex flex-col gap-3 mt-3'"
          >
            <PostsPostSkeleton v-for="n in (viewMode === 'grid' ? 3 : 2)" :key="n" :variant="viewMode" />
          </div>

          <div ref="sentinel" class="mt-12 flex flex-col items-center justify-center gap-3 text-center">
            <p v-if="loadMoreError" class="type-meta text-danger">
              Couldn’t load older posts. Check your connection and retry.
            </p>

            <button
              v-if="hasMore"
              type="button"
              :disabled="isLoadingMore"
              class="ds-btn-secondary rounded-lg disabled:opacity-50"
              @click="loadMore"
            >
              <span>{{ isLoadingMore ? 'Loading...' : 'Load more posts' }}</span>
            </button>

            <div v-else class="type-meta">
              End of archive · <PostsRollingNumber :value="total ?? posts.length" suffix=" posts" />
            </div>
          </div>
        </template>
      </div>

      <!-- Keyboard shortcut bar -->
      <div class="hidden md:flex items-center justify-center gap-4 mt-14 pt-6 border-t border-line type-meta">
        <span><kbd class="kbd-cap">/</kbd> search</span>
        <span><kbd class="kbd-cap">J</kbd> <kbd class="kbd-cap">K</kbd> navigate</span>
        <span><kbd class="kbd-cap">↵</kbd> open</span>
        <span><kbd class="kbd-cap">V</kbd> toggle view</span>
        <span><kbd class="kbd-cap">Esc</kbd> close</span>
      </div>
    </div>

    <PostsPostReaderLayer
      :post="readerPost"
      :source-rect="readerSourceRect"
      :is-bookmarked="readerPost ? bookmarkSet.has(readerPost.slug) : false"
      :now-ms="nowMs"
      @close="handleReaderClose"
      @closed="handleReaderClosed"
      @toggle-bookmark="toggleBookmark"
      @copied="showToast('Link copied')"
    />

    <Transition name="toast">
      <div
        v-if="toastMessage"
        role="status"
        aria-live="polite"
        class="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-[120] inline-flex items-center gap-2 rounded-lg bg-ink text-canvas px-4 py-2 text-xs font-mono shadow-dock dark:shadow-none pointer-events-none"
      >
        <svg class="w-4 h-4 text-success" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        {{ toastMessage }}
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.pill-indicator {
  transition:
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 160ms cubic-bezier(0.22, 1, 0.36, 1);
}

.thumb-ease {
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.kbd-cap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 0.25rem;
  border-radius: 0.25rem;
  border: 1px solid rgb(var(--color-line-strong));
  background: rgb(var(--color-surface));
  color: rgb(var(--color-ink-secondary));
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 11px;
  font-weight: 400;
  line-height: 1;
}

.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

input[type='search']::-webkit-search-decoration,
input[type='search']::-webkit-search-cancel-button,
input[type='search']::-webkit-search-results-button,
input[type='search']::-webkit-search-results-decoration {
  display: none;
  -webkit-appearance: none;
}

.post-list-move {
  transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
.post-list-enter-active {
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.post-list-leave-active {
  transition: opacity 150ms cubic-bezier(0.22, 1, 0.36, 1), transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
}
.post-list-enter-from,
.post-list-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}

.popover-enter-active,
.popover-leave-active {
  transition: opacity 160ms cubic-bezier(0.22, 1, 0.36, 1), transform 160ms cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: top right;
}
.popover-enter-from,
.popover-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (prefers-reduced-motion: reduce) {
  .pill-indicator,
  .thumb-ease,
  .post-list-move,
  .post-list-enter-active,
  .post-list-leave-active,
  .toast-enter-active,
  .toast-leave-active,
  .popover-enter-active,
  .popover-leave-active {
    transition: none;
  }
}
</style>
