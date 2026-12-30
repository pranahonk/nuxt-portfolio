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
  title: 'Writing & Tech Dispatches | Prana Wijaya',
  description: 'Curated engineering essays, JavaScript deep dives, AI notes, and trending technical dispatches by Prana Apsara Wijaya.',
  ogTitle: 'Writing & Tech Dispatches | Prana Wijaya',
  ogDescription: 'Curated engineering essays, JavaScript deep dives, AI notes, and trending technical dispatches.',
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
      href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap',
    },
  ],
})

// SSR-friendly initial fetch so crawlers & first paint get real content immediately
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

// Interactive UX state
const searchQuery = ref('')
const activeTag = ref<string>('all')
const sortMode = ref<'newest' | 'oldest' | 'score'>('newest')
const viewMode = ref<'grid' | 'list'>('grid')
const bookmarkedSlugs = ref<string[]>([])
const keyboardIndex = ref<number>(-1)
const scrollProgress = ref(0)
const nowMs = useState<number>('posts-now-ms', () => Date.now())

// Shared-element reader layer state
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

// Sort dropdown menu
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

// Refs
const feedRootEl = ref<HTMLElement | null>(null)
const searchInputEl = ref<HTMLInputElement | null>(null)
const sentinel = ref<HTMLElement | null>(null)
const tabListEl = ref<HTMLElement | null>(null)
const pillStyle = ref<{ transform: string; width: string; opacity: number }>({
  transform: 'translateX(0px)',
  width: '0px',
  opacity: 0,
})

// FLIP Layout Animation helper
function runWithFlip(mutate: () => void) {
  if (!import.meta.client || reducedMotion.value || !feedRootEl.value) {
    mutate()
    return
  }
  const snapshot = captureFlipSnapshot(feedRootEl.value)
  mutate()
  nextTick(() => {
    playFlipLayout(feedRootEl.value, snapshot, {
      duration: 460,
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

// Toast feedback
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

// Load preferences & bookmarks client-side only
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
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('resize', updatePillPosition, { passive: true })
  handleScroll()
  nextTick(() => updatePillPosition())
})

onBeforeUnmount(() => {
  if (!import.meta.client) return
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('click', handleClickOutside)
  window.removeEventListener('scroll', handleScroll)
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

// Dynamic tag chips with counts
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

function handleScroll() {
  if (!import.meta.client) return
  const doc = document.documentElement
  const max = doc.scrollHeight - window.innerHeight
  scrollProgress.value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
}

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
  <div class="posts-page relative min-h-[75vh] pb-20 overflow-x-clip">
    <!-- Top Scroll Progress Hairline -->
    <div
      class="fixed top-0 left-0 right-0 h-[2px] z-50 pointer-events-none origin-left bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-400 transition-transform duration-75"
      :style="{ transform: `scaleX(${scrollProgress})` }"
      aria-hidden="true"
    />

    <!-- Ambient top radial wash -->
    <div
      class="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] max-w-[140vw] h-[360px] rounded-full bg-gradient-to-b from-indigo-500/10 via-violet-500/5 to-transparent dark:from-indigo-500/15 dark:via-violet-500/5 blur-3xl -z-0"
      aria-hidden="true"
    />

    <div class="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      <!-- ── MASTHEAD ────────────────────────────────────────────── -->
      <header class="mb-8 sm:mb-10">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4 hero-stagger" style="--stagger: 0ms">
          <div class="inline-flex items-center gap-2 rounded-full border border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 backdrop-blur-sm px-3 py-1 text-[11px] font-mono text-slate-600 dark:text-slate-300 shadow-sm">
            <span
              :class="[
                'h-2 w-2 rounded-full',
                latestPostAge?.stale
                  ? 'bg-amber-500'
                  : 'bg-emerald-500 live-pulse',
              ]"
              aria-hidden="true"
            />
            <span v-if="latestPostAge">
              Latest dispatch · <time :datetime="latestPostAge.iso" class="font-semibold text-slate-900 dark:text-white tabular-nums">{{ latestPostAge.relative }}</time>
            </span>
            <span v-else>Editorial Feed</span>
          </div>

          <div class="hidden sm:flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <PostsRollingNumber :value="total ?? posts.length" :suffix="total !== null ? ' indexed' : '+ indexed'" :roll-on-mount="true" />
            <span aria-hidden="true">·</span>
            <span>Press <kbd class="kbd-cap">/</kbd> to search</span>
            <span><kbd class="kbd-cap">V</kbd> view</span>
          </div>
        </div>

        <h1 class="hero-stagger text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] max-w-3xl" style="--stagger: 55ms">
          Writing <span class="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500 dark:from-indigo-400 dark:via-violet-400 dark:to-cyan-300">&amp; Dispatches</span>
        </h1>
        <p class="hero-stagger mt-3 text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed" style="--stagger: 105ms">
          Engineering essays, JavaScript notes, AI research, and curated stories. Click any card to expand it into a reading layer.
        </p>
      </header>

      <!-- ── STICKY GLASS COMMAND DOCK ───────────────────────────── -->
      <section
        aria-label="Filter and search posts"
        class="hero-stagger sticky top-3 z-30 mb-8 rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white/80 dark:bg-slate-900/75 backdrop-blur-xl shadow-lg shadow-slate-900/5 dark:shadow-black/30 p-2.5 sm:p-3"
        style="--stagger: 150ms"
      >
        <div class="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <!-- Search input with morphing keycap / clear button -->
          <div class="relative flex-1 min-w-0">
            <svg
              class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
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
              placeholder="Search titles, topics, or authors..."
              aria-label="Search blog posts"
              class="w-full h-10 pl-9 pr-9 sm:pr-14 rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/90 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
            />
            <div class="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center w-6 h-6">
              <Transition name="morph-slot" mode="out-in">
                <button
                  v-if="searchQuery"
                  key="clear"
                  type="button"
                  aria-label="Clear search"
                  class="h-6 w-6 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  @click="clearSearch"
                >
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
                <kbd
                  v-else
                  key="slash"
                  class="hidden sm:inline-flex items-center justify-center kbd-cap pointer-events-none"
                >
                  /
                </kbd>
              </Transition>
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
                class="h-10 inline-flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/90 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-600 px-3 text-xs font-mono font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500/20 cursor-pointer transition-colors whitespace-nowrap"
                @click="sortMenuOpen = !sortMenuOpen"
              >
                <span>{{ activeSortLabel }}</span>
                <svg
                  :class="['w-3.5 h-3.5 text-slate-400 dark:text-slate-500 chevron-spring', sortMenuOpen ? 'rotate-180' : '']"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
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
                  class="absolute left-0 lg:left-auto lg:right-0 mt-2 w-48 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-xl shadow-slate-900/10 dark:shadow-black/40 p-1 z-40"
                >
                  <li v-for="option in sortOptions" :key="option.value" role="option" :aria-selected="sortMode === option.value">
                    <button
                      type="button"
                      :class="[
                        'w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                        sortMode === option.value
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800',
                      ]"
                      @click="selectSort(option.value)"
                    >
                      <span class="flex flex-col">
                        <span class="text-xs font-mono font-medium leading-tight">{{ option.label }}</span>
                        <span class="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{{ option.hint }}</span>
                      </span>
                      <svg
                        v-if="sortMode === option.value"
                        class="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.5"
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

            <!-- Segmented View Toggle with spring sliding thumb -->
            <div
              role="group"
              aria-label="Layout view"
              class="relative inline-grid grid-cols-2 h-10 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-100/90 dark:bg-slate-950/70"
            >
              <span
                class="thumb-spring pointer-events-none absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-lg bg-white dark:bg-slate-800 shadow-sm border border-slate-200/70 dark:border-slate-700/70"
                :style="{ transform: viewMode === 'grid' ? 'translateX(4px)' : 'translateX(calc(100% + 4px))' }"
                aria-hidden="true"
              />
              <button
                type="button"
                aria-label="Grid view"
                :aria-pressed="viewMode === 'grid'"
                :class="[
                  'relative z-10 w-9 h-full rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer',
                  viewMode === 'grid' ? 'text-slate-900 dark:text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200',
                ]"
                @click="setViewMode('grid')"
              >
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
                  'relative z-10 w-9 h-full rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer',
                  viewMode === 'list' ? 'text-slate-900 dark:text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200',
                ]"
                @click="setViewMode('list')"
              >
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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

        <!-- Spring Sliding Pill Tag Filter Strip with Rolling Numbers -->
        <div class="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
          <div class="relative overflow-x-auto no-scrollbar -mx-1 px-1 flex-1">
            <div ref="tabListEl" role="tablist" aria-label="Filter by topic" class="relative inline-flex items-center gap-1 min-w-max">
              <span
                class="pill-indicator pointer-events-none absolute top-0 bottom-0 left-0 rounded-lg bg-slate-900 dark:bg-white shadow-sm"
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
                  'relative z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                  activeTag === tab.key
                    ? [
                        'text-white dark:text-slate-950',
                        pillStyle.opacity === 0 ? 'bg-slate-900 dark:bg-white shadow-sm' : '',
                      ]
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white',
                ]"
                @click="selectTag(tab.key)"
              >
                <svg
                  v-if="tab.key === 'saved'"
                  class="w-3 h-3"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
                <span>{{ tab.label }}</span>
                <span
                  :class="[
                    'font-mono text-[10px] tabular-nums',
                    activeTag === tab.key
                      ? 'text-white/70 dark:text-slate-950/60'
                      : 'text-slate-400 dark:text-slate-500',
                  ]"
                >
                  <PostsRollingNumber :value="tab.count" />
                </span>
              </button>
            </div>
          </div>

          <Transition name="chip-fade">
            <button
              v-if="hasActiveFilter"
              type="button"
              class="shrink-0 text-xs font-mono text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
              @click="resetFilters"
            >
              Reset
            </button>
          </Transition>
        </div>
      </section>

      <!-- Live Filter Summary with Rolling Number -->
      <Transition name="chip-fade">
        <div
          v-if="hasActiveFilter && posts.length > 0"
          class="mb-5 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400"
          aria-live="polite"
        >
          <span class="inline-flex items-center gap-1.5 flex-wrap">
            <span>Showing</span>
            <strong class="text-slate-900 dark:text-white">
              <PostsRollingNumber :value="filteredPosts.length" />
            </strong>
            <span>{{ filteredPosts.length === 1 ? 'dispatch' : 'dispatches' }}</span>
            <template v-if="activeTag !== 'all'">in <strong>{{ activeTag === 'saved' ? 'Saved' : formatTagLabel(activeTag) }}</strong></template>
            <template v-if="searchQuery.trim()">matching “{{ searchQuery.trim() }}”</template>
          </span>
        </div>
      </Transition>

      <!-- ── MAIN FEED CONTAINER (FLIP ROOT) ─────────────────────── -->
      <div ref="feedRootEl">
        <!-- Initial Error State -->
        <div
          v-if="initialError && !posts.length"
          class="rounded-3xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-10 text-center"
        >
          <h2 class="text-lg font-semibold text-rose-900 dark:text-rose-200 mb-2">Couldn’t load dispatches</h2>
          <p class="text-sm text-rose-700 dark:text-rose-300/80 mb-5">Something went wrong while fetching the latest posts.</p>
          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
            @click="retryInitial"
          >
            Try again
          </button>
        </div>

        <!-- Empty Repo State -->
        <div
          v-else-if="!posts.length"
          class="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center"
        >
          <h2 class="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-2">No dispatches yet</h2>
          <p class="text-sm text-slate-500 dark:text-slate-400">New engineering notes and curated reads will appear here.</p>
        </div>

        <!-- Empty Filter State -->
        <Transition v-else-if="!filteredPosts.length" name="state-fade" appear>
          <div class="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40 p-12 text-center">
            <div class="mx-auto mb-4 h-12 w-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
            <h2 class="text-lg font-semibold text-slate-900 dark:text-white mb-1.5">
              {{ activeTag === 'saved' ? 'No saved dispatches yet' : 'No matching dispatches' }}
            </h2>
            <p class="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6">
              {{ activeTag === 'saved'
                ? 'Click the bookmark icon on any card to keep it handy for later reading.'
                : hasMore
                  ? 'No matches in the currently loaded batch. You can clear filters or load older dispatches.'
                  : 'Try a broader keyword or clear your active topic filter.' }}
            </p>
            <div class="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                class="inline-flex items-center rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                @click="resetFilters"
              >
                Reset filters
              </button>
              <button
                v-if="hasMore && activeTag !== 'saved'"
                type="button"
                :disabled="isLoadingMore"
                class="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition-colors cursor-pointer disabled:opacity-50"
                @click="loadMore"
              >
                {{ isLoadingMore ? 'Loading...' : 'Load older posts' }}
              </button>
            </div>
          </div>
        </Transition>

        <!-- Main Editorial Feed -->
        <template v-else>
          <!-- Featured Hero Card -->
          <div v-if="featuredPost" class="mb-7">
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
              @copied="showToast('Link copied to clipboard')"
              @open-layer="handleOpenLayer"
            />
          </div>

          <!-- Grid View -->
          <TransitionGroup
            v-if="viewMode === 'grid'"
            tag="div"
            name="post-list"
            class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6"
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
              @copied="showToast('Link copied to clipboard')"
              @open-layer="handleOpenLayer"
            />
          </TransitionGroup>

          <!-- Compact List View -->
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
              @copied="showToast('Link copied to clipboard')"
              @open-layer="handleOpenLayer"
            />
          </TransitionGroup>

          <!-- Loading More Skeletons -->
          <div
            v-if="isLoadingMore"
            :class="viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 mt-6' : 'flex flex-col gap-3 mt-3'"
          >
            <PostsPostSkeleton v-for="n in (viewMode === 'grid' ? 3 : 2)" :key="n" :variant="viewMode" />
          </div>

          <!-- Pagination Sentinel & Button -->
          <div ref="sentinel" class="mt-12 flex flex-col items-center justify-center gap-3 text-center">
            <p v-if="loadMoreError" class="text-xs font-mono text-rose-600 dark:text-rose-400">
              Couldn’t load older posts. Check your connection and retry.
            </p>

            <button
              v-if="hasMore"
              type="button"
              :disabled="isLoadingMore"
              class="group inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-6 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 shadow-sm hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-300 transition-all cursor-pointer disabled:opacity-50"
              @click="loadMore"
            >
              <svg
                v-if="isLoadingMore"
                class="w-4 h-4 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" />
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
              </svg>
              <span>{{ isLoadingMore ? 'Loading more dispatches...' : 'Load more dispatches' }}</span>
            </button>

            <div
              v-else
              class="inline-flex items-center gap-2 rounded-full border border-slate-200/80 dark:border-slate-800 px-4 py-1.5 text-xs font-mono text-slate-500 dark:text-slate-400"
            >
              <span>End of archive</span>
              <span aria-hidden="true">·</span>
              <PostsRollingNumber :value="total ?? posts.length" suffix=" dispatches" />
            </div>
          </div>
        </template>
      </div>

      <!-- Subtle Keyboard Shortcut Bar -->
      <div class="hidden md:flex items-center justify-center gap-4 mt-14 pt-6 border-t border-slate-200/70 dark:border-slate-800/70 text-[11px] font-mono text-slate-400 dark:text-slate-500">
        <span><kbd class="kbd-cap">/</kbd> search</span>
        <span><kbd class="kbd-cap">J</kbd> <kbd class="kbd-cap">K</kbd> navigate</span>
        <span><kbd class="kbd-cap">↵</kbd> expand</span>
        <span><kbd class="kbd-cap">V</kbd> toggle view</span>
        <span><kbd class="kbd-cap">Esc</kbd> close</span>
      </div>
    </div>

    <!-- Shared-Element Growth New Layer Reader -->
    <PostsPostReaderLayer
      :post="readerPost"
      :source-rect="readerSourceRect"
      :is-bookmarked="readerPost ? bookmarkSet.has(readerPost.slug) : false"
      :now-ms="nowMs"
      @close="handleReaderClose"
      @closed="handleReaderClosed"
      @toggle-bookmark="toggleBookmark"
      @copied="showToast('Link copied to clipboard')"
    />

    <!-- Floating Toast Notification -->
    <Transition name="toast">
      <div
        v-if="toastMessage"
        role="status"
        aria-live="polite"
        class="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-[120] inline-flex items-center gap-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-950 px-4 py-2 text-xs font-mono font-medium shadow-xl shadow-slate-900/20 pointer-events-none"
      >
        <svg class="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        {{ toastMessage }}
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.posts-page {
  font-family: 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, sans-serif;
}

.posts-page :deep(.font-mono),
.posts-page .font-mono {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
}

.hero-stagger {
  animation: hero-rise 460ms cubic-bezier(0.22, 1.12, 0.36, 1) var(--stagger, 0ms) both;
}

@keyframes hero-rise {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}

.pill-indicator {
  transition:
    transform 380ms cubic-bezier(0.34, 1.32, 0.64, 1),
    width 320ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 180ms ease;
}

.thumb-spring {
  transition: transform 380ms cubic-bezier(0.34, 1.36, 0.64, 1);
}

.chevron-spring {
  transition: transform 320ms cubic-bezier(0.34, 1.45, 0.64, 1);
}

.kbd-cap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.35rem;
  height: 1.3rem;
  padding: 0 0.35rem;
  border-radius: 0.35rem;
  border: 1px solid rgb(203 213 225 / 0.9);
  background: rgb(255 255 255 / 0.8);
  color: rgb(71 85 105);
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
  box-shadow: 0 1px 0 rgb(203 213 225 / 0.7);
}

.dark .kbd-cap {
  border-color: rgb(51 65 85 / 0.9);
  background: rgb(15 23 42 / 0.9);
  color: rgb(148 163 184);
  box-shadow: 0 1px 0 rgb(15 23 42);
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

.live-pulse {
  animation: live-ring 2.2s ease-in-out infinite;
}

@keyframes live-ring {
  0%, 100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.55); }
  50% { box-shadow: 0 0 0 5px rgba(16, 185, 129, 0); }
}

/* Explicit layout, enter, and crisp faster exit animations */
.post-list-move {
  transition: transform 420ms cubic-bezier(0.22, 1.12, 0.36, 1);
}

.post-list-enter-active {
  transition:
    opacity 320ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 380ms cubic-bezier(0.22, 1.18, 0.36, 1);
}

.post-list-leave-active {
  transition:
    opacity 180ms cubic-bezier(0.4, 0, 1, 1),
    transform 200ms cubic-bezier(0.4, 0, 1, 1),
    filter 180ms ease;
}

.post-list-enter-from {
  opacity: 0;
  transform: translateY(14px) scale(0.97);
}

.post-list-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.94);
  filter: blur(2px);
}

/* Search slash <-> clear icon morph */
.morph-slot-enter-active,
.morph-slot-leave-active {
  transition: opacity 150ms ease, transform 200ms cubic-bezier(0.34, 1.45, 0.64, 1);
}
.morph-slot-enter-from {
  opacity: 0;
  transform: scale(0.6) rotate(-45deg);
}
.morph-slot-leave-to {
  opacity: 0;
  transform: scale(0.6) rotate(45deg);
}

.chip-fade-enter-active {
  transition: opacity 220ms ease, transform 260ms cubic-bezier(0.34, 1.36, 0.64, 1);
}
.chip-fade-leave-active {
  transition: opacity 140ms ease, transform 160ms ease;
}
.chip-fade-enter-from,
.chip-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.95);
}

.state-fade-enter-active {
  transition: opacity 280ms ease, transform 340ms cubic-bezier(0.22, 1.15, 0.36, 1);
}
.state-fade-enter-from {
  opacity: 0;
  transform: translateY(10px) scale(0.98);
}

.toast-enter-active {
  transition: opacity 200ms ease, transform 340ms cubic-bezier(0.34, 1.45, 0.64, 1);
}
.toast-leave-active {
  transition: opacity 160ms ease, transform 180ms cubic-bezier(0.4, 0, 1, 1);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 14px) scale(0.92);
}

.popover-enter-active {
  transition: opacity 180ms ease, transform 240ms cubic-bezier(0.34, 1.36, 0.64, 1);
  transform-origin: top right;
}
.popover-leave-active {
  transition: opacity 130ms ease, transform 150ms cubic-bezier(0.4, 0, 1, 1);
  transform-origin: top right;
}
.popover-enter-from,
.popover-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.95);
}

@media (prefers-reduced-motion: reduce) {
  .hero-stagger,
  .live-pulse {
    animation: none;
  }
  .pill-indicator,
  .thumb-spring,
  .chevron-spring,
  .post-list-move,
  .post-list-enter-active,
  .post-list-leave-active,
  .morph-slot-enter-active,
  .morph-slot-leave-active,
  .chip-fade-enter-active,
  .chip-fade-leave-active,
  .state-fade-enter-active,
  .toast-enter-active,
  .toast-leave-active,
  .popover-enter-active,
  .popover-leave-active {
    transition: none;
  }
}
</style>
