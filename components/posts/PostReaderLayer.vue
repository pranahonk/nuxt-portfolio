<script setup lang="ts">
import {
  formatRelativeDate,
  formatShortDate,
  getCoverAccent,
  getDisplayTags,
  parsePostMeta,
  type PostSummary,
} from '~/utils/post-format'
import { animateSpring, usePrefersReducedMotion } from '~/composables/useMotion'

interface FullPost extends PostSummary {
  content?: string
  updated_at?: string
}

const props = defineProps<{
  post: PostSummary | null
  sourceRect: DOMRect | null
  isBookmarked: boolean
  nowMs: number
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'closed'): void
  (e: 'toggle-bookmark', slug: string): void
  (e: 'copied'): void
}>()

const reducedMotion = usePrefersReducedMotion()

const sheetEl = ref<HTMLElement | null>(null)
const scrollContainerEl = ref<HTMLElement | null>(null)
const closeBtnEl = ref<HTMLButtonElement | null>(null)

const isVisible = ref(false)
const isClosing = ref(false)
const contentReady = ref(false)
const readProgress = ref(0)
const copied = ref(false)
const bookmarkPulse = ref(false)
const imageFailed = ref(false)
const swipeY = ref(0)
const isDraggingHandle = ref(false)
let dragStartY = 0
let lastDragY = 0
let lastDragTime = 0
let dragVelocity = 0

const fullPost = ref<FullPost | null>(null)
const fetchError = ref(false)
const loadingContent = ref(false)

// Live transform state for the shared-element growth layer
const progress = ref(0) // 0 = source card rect, 1 = expanded reader layer
const currentOriginRect = ref<{ left: number; top: number; width: number; height: number; radius: number }>({
  left: 0,
  top: 0,
  width: 320,
  height: 240,
  radius: 16,
})
let cancelSpring: (() => void) | null = null
let activeSlug = ''
let sessionToken = 0

const meta = computed(() => props.post ? parsePostMeta(props.post) : null)
const accent = computed(() => props.post ? getCoverAccent(props.post) : null)
const displayTags = computed(() => props.post ? getDisplayTags(props.post.tags) : [])
const thumbnailUrl = computed(() => {
  if (imageFailed.value || !props.post) return null
  return props.post.thumbnail?.[0]?.url || null
})

function computeTargetRect() {
  if (!import.meta.client) {
    return { left: 40, top: 32, width: 880, height: 700, radius: 28 }
  }
  const vw = window.innerWidth
  const vh = window.innerHeight
  const isMobile = vw < 640
  if (isMobile) {
    return { left: 0, top: 12, width: vw, height: vh - 12, radius: 24 }
  }
  const width = Math.min(860, vw - 48)
  const height = Math.min(vh - 48, 920)
  return {
    left: (vw - width) / 2,
    top: (vh - height) / 2,
    width,
    height,
    radius: 28,
  }
}

const targetRect = ref(computeTargetRect())

const layerStyle = computed(() => {
  const t = progress.value
  const from = currentOriginRect.value
  const to = targetRect.value
  const clamped = Math.max(0, Math.min(1.06, t))
  const left = from.left + (to.left - from.left) * clamped
  const top = from.top + (to.top - from.top) * clamped + swipeY.value
  const width = Math.max(120, from.width + (to.width - from.width) * clamped)
  const height = Math.max(120, from.height + (to.height - from.height) * clamped)
  const radius = Math.max(0, from.radius + (to.radius - from.radius) * Math.min(1, Math.max(0, t)))

  return {
    transform: `translate3d(${left}px, ${top}px, 0)`,
    width: `${width}px`,
    height: `${height}px`,
    borderRadius: `${radius}px`,
    opacity: isClosing.value && reducedMotion.value ? 0 : Math.min(1, Math.max(0.15, t * 2.2 + 0.15)),
  }
})

const backdropStyle = computed(() => ({
  opacity: Math.max(0, Math.min(1, progress.value) - Math.max(0, swipeY.value) / 480),
}))

function onHandleDown(event: PointerEvent) {
  if (event.button !== 0 && event.pointerType === 'mouse') return
  isDraggingHandle.value = true
  dragStartY = event.clientY
  lastDragY = event.clientY
  lastDragTime = performance.now()
  dragVelocity = 0
  ;(event.currentTarget as HTMLElement)?.setPointerCapture?.(event.pointerId)
}

function onHandleMove(event: PointerEvent) {
  if (!isDraggingHandle.value) return
  const delta = event.clientY - dragStartY
  const now = performance.now()
  dragVelocity = (event.clientY - lastDragY) / Math.max(now - lastDragTime, 1)
  lastDragY = event.clientY
  lastDragTime = now
  swipeY.value = delta < 0 ? delta * 0.2 : delta
}

function onHandleUp() {
  if (!isDraggingHandle.value) return
  isDraggingHandle.value = false
  if (swipeY.value > 110 || dragVelocity > 0.55) {
    requestClose()
  } else {
    const from = swipeY.value
    cancelSpring?.()
    cancelSpring = animateSpring({
      from,
      to: 0,
      stiffness: 360,
      damping: 30,
      precision: 0.4,
      onUpdate: (v) => { swipeY.value = v },
    })
  }
}

function findLiveSourceRect(slug: string): DOMRect | null {
  if (!import.meta.client) return null
  const el = document.querySelector<HTMLElement>(`[data-card-slug="${CSS.escape(slug)}"]`)
  if (!el) return null
  const rect = el.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return null
  return rect
}

async function fetchFullArticle(slug: string) {
  loadingContent.value = true
  fetchError.value = false
  fullPost.value = null
  try {
    const res = await $fetch<FullPost>(`/api/posts/${encodeURIComponent(slug)}`)
    if (activeSlug === slug) {
      fullPost.value = res
    }
  } catch {
    if (activeSlug === slug) fetchError.value = true
  } finally {
    if (activeSlug === slug) loadingContent.value = false
  }
}

function lockScroll(lock: boolean) {
  if (!import.meta.client) return
  if (lock) {
    const scrollbarW = window.innerWidth - document.documentElement.clientWidth
    document.body.style.overflow = 'hidden'
    if (scrollbarW > 0) document.body.style.paddingRight = `${scrollbarW}px`
  } else {
    document.body.style.overflow = ''
    document.body.style.paddingRight = ''
  }
}

function openLayer(post: PostSummary, sourceRect: DOMRect | null) {
  sessionToken += 1
  activeSlug = post.slug
  isClosing.value = false
  isVisible.value = true
  contentReady.value = false
  readProgress.value = 0
  swipeY.value = 0
  imageFailed.value = false
  copied.value = false

  targetRect.value = computeTargetRect()
  const rect = sourceRect ?? findLiveSourceRect(post.slug)
  if (rect) {
    currentOriginRect.value = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      radius: 20,
    }
  } else {
    currentOriginRect.value = {
      left: targetRect.value.left + 24,
      top: targetRect.value.top + 60,
      width: Math.max(240, targetRect.value.width - 48),
      height: Math.max(200, targetRect.value.height - 120),
      radius: 24,
    }
  }

  lockScroll(true)
  fetchFullArticle(post.slug)

  cancelSpring?.()
  if (reducedMotion.value) {
    progress.value = 1
    contentReady.value = true
    nextTick(() => closeBtnEl.value?.focus())
    return
  }

  progress.value = 0
  nextTick(() => {
    cancelSpring = animateSpring({
      from: 0,
      to: 1,
      stiffness: 290,
      damping: 27,
      mass: 0.95,
      onUpdate: (val) => {
        progress.value = val
        if (val > 0.55 && !contentReady.value) contentReady.value = true
      },
      onComplete: () => {
        contentReady.value = true
        closeBtnEl.value?.focus()
      },
    })
  })
}

function requestClose() {
  if (!isVisible.value || isClosing.value) return
  const closingToken = sessionToken
  isClosing.value = true
  contentReady.value = false

  // Re-measure live source card rect so shrinking targets exact current scroll position
  const liveRect = findLiveSourceRect(activeSlug)
  if (liveRect) {
    currentOriginRect.value = {
      left: liveRect.left,
      top: liveRect.top,
      width: liveRect.width,
      height: liveRect.height,
      radius: 20,
    }
  }

  cancelSpring?.()
  if (reducedMotion.value) {
    finishClose(closingToken)
    return
  }

  cancelSpring = animateSpring({
    from: progress.value,
    to: 0,
    stiffness: 380,
    damping: 34,
    mass: 0.85,
    onUpdate: (val) => {
      if (closingToken !== sessionToken) return
      progress.value = val
    },
    onComplete: () => {
      finishClose(closingToken)
    },
  })
}

function finishClose(token = sessionToken) {
  // Ignore stale close callbacks if a new card was opened mid-exit
  if (token !== sessionToken) return
  isVisible.value = false
  isClosing.value = false
  progress.value = 0
  swipeY.value = 0
  lockScroll(false)
  const slugToRestore = activeSlug
  activeSlug = ''
  emit('close')
  emit('closed')
  if (import.meta.client && slugToRestore) {
    nextTick(() => {
      const link = document.querySelector<HTMLElement>(`[data-card-slug="${CSS.escape(slugToRestore)}"] a`)
      link?.focus({ preventScroll: true })
    })
  }
}

watch(() => props.post, (next) => {
  if (next) {
    openLayer(next, props.sourceRect)
  } else if (isVisible.value && !isClosing.value) {
    requestClose()
  }
})

function handleScroll() {
  const el = scrollContainerEl.value
  if (!el) return
  const max = el.scrollHeight - el.clientHeight
  readProgress.value = max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0
}

function handleResize() {
  if (!isVisible.value) return
  targetRect.value = computeTargetRect()
}

function handleKeydown(event: KeyboardEvent) {
  if (!isVisible.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    requestClose()
  }
}

function onBookmark() {
  if (!props.post) return
  bookmarkPulse.value = false
  nextTick(() => {
    bookmarkPulse.value = true
    window.setTimeout(() => { bookmarkPulse.value = false }, 420)
  })
  emit('toggle-bookmark', props.post.slug)
}

async function onCopyLink() {
  if (!props.post || !import.meta.client) return
  const url = `${window.location.origin}/posts/${props.post.slug}`
  try {
    await navigator.clipboard.writeText(url)
  } catch {
    const input = document.createElement('input')
    input.value = url
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
  }
  copied.value = true
  emit('copied')
  window.setTimeout(() => { copied.value = false }, 1800)
}

function handleBackdropClick() {
  requestClose()
}

onMounted(() => {
  window.addEventListener('resize', handleResize, { passive: true })
  window.addEventListener('keydown', handleKeydown, true)
})

onBeforeUnmount(() => {
  cancelSpring?.()
  lockScroll(false)
  if (import.meta.client) {
    window.removeEventListener('resize', handleResize)
    window.removeEventListener('keydown', handleKeydown, true)
  }
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isVisible && post && meta && accent"
      class="reader-root fixed inset-0 z-[100]"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="`reader-title-${post.slug}`"
    >
      <!-- Backdrop scrim -->
      <div
        class="fixed inset-0 bg-slate-950/60 dark:bg-black/75 backdrop-blur-md transition-opacity"
        :style="backdropStyle"
        aria-hidden="true"
        @click="handleBackdropClick"
      />

      <!-- Shared-Element Grown Layer -->
      <div
        ref="sheetEl"
        class="reader-sheet fixed top-0 left-0 flex flex-col overflow-hidden border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-2xl shadow-black/40 will-change-transform"
        :style="layerStyle"
      >
        <!-- Layer reading progress hairline -->
        <div
          class="absolute top-0 left-0 right-0 h-[2.5px] z-30 origin-left bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-400 pointer-events-none"
          :style="{ transform: `scaleX(${readProgress})` }"
          aria-hidden="true"
        />

        <!-- Sticky Top Action Bar (swipe-to-dismiss handle on mobile) -->
        <div
          class="relative z-20 shrink-0 touch-none cursor-grab active:cursor-grabbing flex flex-col justify-center px-4 sm:px-6 pt-2 pb-2.5 sm:py-0 sm:h-14 border-b border-slate-200/75 dark:border-slate-800/85 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl select-none"
          @pointerdown="onHandleDown"
          @pointermove="onHandleMove"
          @pointerup="onHandleUp"
          @pointercancel="onHandleUp"
        >
          <div class="sm:hidden mx-auto w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mb-2" aria-hidden="true" />
          <div class="flex items-center justify-between gap-2 w-full">
          <div class="flex items-center gap-2 min-w-0">
            <span :class="['inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-mono font-medium shrink-0', accent.badgeClass]">
              {{ meta.sourceLabel }}
            </span>
            <span class="hidden sm:inline text-xs font-mono text-slate-400 dark:text-slate-500 truncate">
              /{{ post.slug }}
            </span>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <!-- Morphing copy link button -->
            <button
              type="button"
              :aria-label="copied ? 'Link copied' : 'Copy link'"
              :class="[
                'morph-btn h-8 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-mono border transition-all duration-300 cursor-pointer overflow-hidden',
                copied
                  ? 'px-3 bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                  : 'px-2.5 bg-transparent border-slate-200/80 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
              ]"
              @click="onCopyLink"
            >
              <svg v-if="!copied" class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              <svg v-else class="w-3.5 h-3.5 shrink-0 check-draw" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span v-if="copied" class="font-medium">Copied</span>
            </button>

            <!-- Bookmark button -->
            <button
              type="button"
              :aria-pressed="isBookmarked"
              :aria-label="isBookmarked ? 'Remove bookmark' : 'Save for later'"
              :class="[
                'relative h-8 w-8 rounded-lg border inline-flex items-center justify-center transition-all cursor-pointer',
                isBookmarked
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300/60 dark:border-indigo-700/60'
                  : 'text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800',
                bookmarkPulse ? 'bookmark-spring' : '',
              ]"
              @click="onBookmark"
            >
              <span v-if="bookmarkPulse" class="bookmark-ring" aria-hidden="true" />
              <svg class="w-3.5 h-3.5 relative z-10" viewBox="0 0 24 24" :fill="isBookmarked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
            </button>

            <!-- Standalone page link -->
            <NuxtLink
              :to="`/posts/${post.slug}`"
              class="h-8 px-2.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 text-xs font-mono font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 inline-flex items-center gap-1 transition-colors"
              @click="lockScroll(false)"
            >
              <span class="hidden sm:inline">Full page</span>
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M7 17L17 7" />
                <path d="M7 7h10v10" />
              </svg>
            </NuxtLink>

            <!-- Close button -->
            <button
              ref="closeBtnEl"
              type="button"
              aria-label="Close reader (Esc)"
              class="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              @pointerdown.stop
              @click="requestClose"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
          </div>
        </div>

        <!-- Scrollable Content Body -->
        <div
          ref="scrollContainerEl"
          class="flex-1 overflow-y-auto overscroll-contain"
          @scroll.passive="handleScroll"
        >
          <!-- Hero Media -->
          <div class="relative w-full aspect-[16/8] sm:aspect-[21/9] overflow-hidden bg-slate-100 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-800">
            <img
              v-if="thumbnailUrl"
              :src="thumbnailUrl"
              :alt="meta.cleanTitle"
              class="h-full w-full object-cover object-center"
              @error="imageFailed = true"
            />
            <div
              v-else
              :class="['h-full w-full bg-gradient-to-br relative flex flex-col justify-between p-6 sm:p-10', accent.bgClass]"
            >
              <div class="reader-blueprint absolute inset-0 opacity-40 dark:opacity-25" aria-hidden="true" />
              <div class="relative flex items-center justify-between">
                <span class="font-mono text-xs tracking-[0.22em] uppercase text-slate-600 dark:text-slate-300 font-semibold">
                  {{ meta.sourceLabel }}
                </span>
                <span
                  v-if="meta.score !== null"
                  class="inline-flex items-center gap-1.5 rounded-full bg-white/85 dark:bg-slate-900/80 border border-amber-500/30 px-3 py-1 font-mono text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums"
                >
                  <svg class="w-3 h-3" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                    <path d="M6 2L11 10H1L6 2Z" />
                  </svg>
                  <PostsRollingNumber :value="meta.score" suffix=" pts" :roll-on-mount="true" />
                </span>
              </div>
              <div class="relative flex items-end justify-between">
                <span class="font-mono text-6xl sm:text-8xl font-bold tracking-tighter text-slate-900/10 dark:text-white/15 select-none leading-none">
                  {{ accent.label }}
                </span>
                <span v-if="meta.author" class="font-mono text-xs text-slate-500 dark:text-slate-400">
                  submitted by @{{ meta.author }}
                </span>
              </div>
            </div>
          </div>

          <!-- Staggered Editorial Copy & Article Content -->
          <div class="max-w-2xl mx-auto px-5 sm:px-8 py-7 sm:py-10">
            <div
              :class="['reader-stage flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono text-slate-500 dark:text-slate-400 mb-3', contentReady ? 'is-ready' : '']"
              style="--stage-delay: 0ms"
            >
              <time :datetime="post.created_at" class="tabular-nums">{{ formatShortDate(post.created_at) }}</time>
              <span aria-hidden="true">·</span>
              <span class="tabular-nums">{{ formatRelativeDate(post.created_at, nowMs) }}</span>
              <template v-if="meta.author">
                <span aria-hidden="true">·</span>
                <span>by {{ meta.author }}</span>
              </template>
            </div>

            <h2
              :id="`reader-title-${post.slug}`"
              :class="['reader-stage text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.15] mb-4', contentReady ? 'is-ready' : '']"
              style="--stage-delay: 55ms"
            >
              {{ meta.cleanTitle }}
            </h2>

            <div
              :class="['reader-stage flex flex-wrap gap-1.5 mb-7', contentReady ? 'is-ready' : '']"
              style="--stage-delay: 100ms"
            >
              <span
                v-for="tag in displayTags"
                :key="tag"
                class="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 text-[11px] font-mono text-slate-600 dark:text-slate-300"
              >
                #{{ tag }}
              </span>
            </div>

            <!-- Article body -->
            <div
              :class="['reader-stage', contentReady ? 'is-ready' : '']"
              style="--stage-delay: 150ms"
            >
              <div v-if="loadingContent" class="space-y-3 py-4">
                <div class="h-4 w-full rounded reader-shimmer" />
                <div class="h-4 w-11/12 rounded reader-shimmer" />
                <div class="h-4 w-4/5 rounded reader-shimmer" />
                <div class="h-4 w-full rounded reader-shimmer mt-5" />
                <div class="h-4 w-3/4 rounded reader-shimmer" />
                <div class="h-28 w-full rounded-xl reader-shimmer mt-6" />
              </div>

              <div
                v-else-if="fetchError"
                class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-6 text-center"
              >
                <p class="text-sm text-slate-600 dark:text-slate-300 mb-4">
                  {{ meta.cleanDescription }}
                </p>
                <NuxtLink
                  :to="`/posts/${post.slug}`"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-sm font-semibold transition-colors"
                  @click="lockScroll(false)"
                >
                  Open full article page
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M7 17L17 7" />
                    <path d="M7 7h10v10" />
                  </svg>
                </NuxtLink>
              </div>

              <div
                v-else-if="fullPost?.content"
                class="prose prose-base sm:prose-lg dark:prose-invert max-w-none prose-a:text-indigo-600 dark:prose-a:text-indigo-400 prose-pre:bg-slate-900 reader-prose"
                v-html="fullPost.content"
              />

              <p v-else class="text-base leading-relaxed text-slate-600 dark:text-slate-300">
                {{ meta.cleanDescription }}
              </p>
            </div>

            <!-- Bottom footer -->
            <div class="mt-10 pt-6 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                @click="requestClose"
              >
                <span>← Back to feed</span>
                <kbd class="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px]">Esc</kbd>
              </button>

              <NuxtLink
                :to="`/posts/${post.slug}`"
                class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 px-4 py-2 text-xs font-mono font-semibold hover:opacity-90 transition-opacity"
                @click="lockScroll(false)"
              >
                Open permalink
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M7 17L17 7" />
                  <path d="M7 7h10v10" />
                </svg>
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.reader-blueprint {
  background-image: radial-gradient(currentColor 1px, transparent 1px);
  background-size: 20px 20px;
  color: rgba(100, 116, 139, 0.35);
}

.reader-stage {
  opacity: 0;
  transform: translateY(14px);
  transition: opacity 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 380ms cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: var(--stage-delay, 0ms);
}

.reader-stage.is-ready {
  opacity: 1;
  transform: translateY(0);
}

.check-draw {
  stroke-dasharray: 24;
  stroke-dashoffset: 24;
  animation: draw-check 260ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes draw-check {
  to { stroke-dashoffset: 0; }
}

.bookmark-spring {
  animation: bm-spring 420ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes bm-spring {
  0% { transform: scale(1); }
  35% { transform: scale(1.32); }
  70% { transform: scale(0.92); }
  100% { transform: scale(1); }
}

.bookmark-ring {
  position: absolute;
  inset: -2px;
  border-radius: 0.6rem;
  border: 2px solid rgb(99 102 241);
  animation: bm-ring 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  pointer-events: none;
}

@keyframes bm-ring {
  from { opacity: 0.7; transform: scale(0.85); }
  to { opacity: 0; transform: scale(1.55); }
}

.reader-shimmer {
  background: linear-gradient(
    90deg,
    rgb(226 232 240 / 0.75) 25%,
    rgb(241 245 249 / 0.95) 50%,
    rgb(226 232 240 / 0.75) 75%
  );
  background-size: 200% 100%;
  animation: shimmer 1.4s infinite linear;
}

.dark .reader-shimmer {
  background: linear-gradient(
    90deg,
    rgb(30 41 59 / 0.85) 25%,
    rgb(51 65 85 / 0.65) 50%,
    rgb(30 41 59 / 0.85) 75%
  );
  background-size: 200% 100%;
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.reader-prose :deep(img) {
  border-radius: 0.75rem;
  max-width: 100%;
  height: auto;
}
.reader-prose :deep(pre) {
  max-width: 100%;
  overflow-x: auto;
  border-radius: 0.75rem;
  background: #1e2430;
  color: #e2e8f0;
  padding: 1rem 1.25rem;
}
.reader-prose :deep(blockquote) {
  border-left-color: #6366f1;
}
.reader-prose :deep(.highlight__panel) {
  display: none;
}

@media (prefers-reduced-motion: reduce) {
  .reader-stage {
    transition: none;
    transform: none;
  }
  .reader-stage.is-ready {
    opacity: 1;
  }
  .check-draw,
  .bookmark-spring,
  .bookmark-ring,
  .reader-shimmer {
    animation: none;
  }
  .check-draw {
    stroke-dashoffset: 0;
  }
}
</style>
