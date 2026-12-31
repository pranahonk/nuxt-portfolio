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

const progress = ref(0)
const currentOriginRect = ref<{ left: number; top: number; width: number; height: number; radius: number }>({
  left: 0,
  top: 0,
  width: 320,
  height: 240,
  radius: 12,
})
let cancelAnim: (() => void) | null = null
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
    return { left: 40, top: 32, width: 860, height: 700, radius: 16 }
  }
  const vw = window.innerWidth
  const vh = window.innerHeight
  if (vw < 640) {
    return { left: 0, top: 16, width: vw, height: vh - 16, radius: 16 }
  }
  const width = Math.min(860, vw - 48)
  const height = Math.min(vh - 48, 920)
  return {
    left: (vw - width) / 2,
    top: (vh - height) / 2,
    width,
    height,
    radius: 16,
  }
}

const targetRect = ref(computeTargetRect())

const layerStyle = computed(() => {
  const t = Math.max(0, Math.min(1, progress.value))
  const from = currentOriginRect.value
  const to = targetRect.value
  const left = from.left + (to.left - from.left) * t
  const top = from.top + (to.top - from.top) * t + swipeY.value
  const width = Math.max(120, from.width + (to.width - from.width) * t)
  const height = Math.max(120, from.height + (to.height - from.height) * t)
  const radius = Math.max(0, from.radius + (to.radius - from.radius) * t)

  return {
    transform: `translate3d(${left}px, ${top}px, 0)`,
    width: `${width}px`,
    height: `${height}px`,
    borderRadius: `${radius}px`,
    opacity: isClosing.value && reducedMotion.value ? 0 : Math.min(1, Math.max(0.25, t * 2 + 0.25)),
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
    cancelAnim?.()
    cancelAnim = animateSpring({
      from,
      to: 0,
      duration: 220,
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
      radius: 12,
    }
  } else {
    currentOriginRect.value = {
      left: targetRect.value.left + 24,
      top: targetRect.value.top + 48,
      width: Math.max(240, targetRect.value.width - 48),
      height: Math.max(200, targetRect.value.height - 96),
      radius: 16,
    }
  }

  lockScroll(true)
  fetchFullArticle(post.slug)

  cancelAnim?.()
  if (reducedMotion.value) {
    progress.value = 1
    contentReady.value = true
    nextTick(() => closeBtnEl.value?.focus())
    return
  }

  progress.value = 0
  nextTick(() => {
    cancelAnim = animateSpring({
      from: 0,
      to: 1,
      duration: 280,
      onUpdate: (val) => {
        progress.value = val
        if (val > 0.5 && !contentReady.value) contentReady.value = true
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

  const liveRect = findLiveSourceRect(activeSlug)
  if (liveRect) {
    currentOriginRect.value = {
      left: liveRect.left,
      top: liveRect.top,
      width: liveRect.width,
      height: liveRect.height,
      radius: 12,
    }
  }

  cancelAnim?.()
  if (reducedMotion.value) {
    finishClose(closingToken)
    return
  }

  cancelAnim = animateSpring({
    from: progress.value,
    to: 0,
    duration: 220,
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
  cancelAnim?.()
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
      class="fixed inset-0 z-[100]"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="`reader-title-${post.slug}`"
    >
      <div
        class="fixed inset-0 bg-black/55 dark:bg-black/75 transition-opacity duration-200 ease-out"
        :style="backdropStyle"
        aria-hidden="true"
        @click="handleBackdropClick"
      />

      <div
        ref="sheetEl"
        class="fixed top-0 left-0 flex flex-col overflow-hidden border border-line-strong bg-surface shadow-dock dark:shadow-none"
        :style="layerStyle"
      >
        <!-- Flat reading progress hairline -->
        <div
          class="absolute top-0 left-0 right-0 h-0.5 z-30 origin-left bg-accent pointer-events-none"
          :style="{ transform: `scaleX(${readProgress})` }"
          aria-hidden="true"
        />

        <!-- Sticky top action bar -->
        <div
          class="relative z-20 shrink-0 touch-none cursor-grab active:cursor-grabbing flex flex-col justify-center px-4 sm:px-6 pt-2 pb-2 sm:py-0 sm:h-14 border-b border-line bg-surface select-none"
          @pointerdown="onHandleDown"
          @pointermove="onHandleMove"
          @pointerup="onHandleUp"
          @pointercancel="onHandleUp"
        >
          <div class="sm:hidden mx-auto w-10 h-1 rounded-full bg-line-strong mb-2" aria-hidden="true" />
          <div class="flex items-center justify-between gap-2 w-full">
            <div class="flex items-center gap-2 min-w-0">
              <span class="ds-chip shrink-0">
                {{ meta.sourceLabel }}
              </span>
              <span class="hidden sm:inline type-meta truncate">
                /{{ post.slug }}
              </span>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                :aria-label="copied ? 'Link copied' : 'Copy link'"
                :class="[
                  'h-8 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-mono border transition-colors duration-150 ease-out cursor-pointer',
                  copied
                    ? 'px-3 bg-surface-sunken border-line-strong text-success'
                    : 'px-2.5 bg-transparent border-line text-ink-secondary hover:bg-surface-sunken hover:text-ink',
                ]"
                @pointerdown.stop
                @click="onCopyLink"
              >
                <svg v-if="!copied" class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
                <svg v-else class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span v-if="copied" class="font-medium">Copied</span>
              </button>

              <button
                type="button"
                :aria-pressed="isBookmarked"
                :aria-label="isBookmarked ? 'Remove bookmark' : 'Save for later'"
                :class="[
                  'h-8 w-8 rounded-lg border inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer',
                  isBookmarked
                    ? 'text-accent bg-surface-sunken border-line-strong'
                    : 'text-ink-secondary border-line hover:bg-surface-sunken hover:text-ink',
                ]"
                @pointerdown.stop
                @click="onBookmark"
              >
                <svg class="w-4 h-4" viewBox="0 0 24 24" :fill="isBookmarked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </button>

              <NuxtLink
                :to="`/posts/${post.slug}`"
                class="h-8 px-2.5 rounded-lg border border-line text-xs font-medium text-ink hover:bg-surface-sunken inline-flex items-center gap-1 transition-colors duration-150 ease-out"
                @pointerdown.stop
                @click="lockScroll(false)"
              >
                <span class="hidden sm:inline">Full page</span>
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M7 17L17 7" />
                  <path d="M7 7h10v10" />
                </svg>
              </NuxtLink>

              <button
                ref="closeBtnEl"
                type="button"
                aria-label="Close reader"
                class="h-8 w-8 rounded-lg bg-surface-sunken hover:bg-line text-ink inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                @pointerdown.stop
                @click="requestClose"
              >
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
          <div class="relative w-full aspect-[16/8] sm:aspect-[21/9] overflow-hidden bg-surface-sunken border-b border-line">
            <img
              v-if="thumbnailUrl"
              :src="thumbnailUrl"
              :alt="meta.cleanTitle"
              class="h-full w-full object-cover object-center"
              @error="imageFailed = true"
            />
            <div
              v-else
              class="h-full w-full bg-surface-sunken flex flex-col justify-between p-6 sm:p-10"
            >
              <div class="flex items-center justify-between">
                <span class="type-meta text-ink-secondary">{{ meta.sourceLabel }}</span>
                <span v-if="meta.score !== null" class="type-meta text-ink-muted">
                  <PostsRollingNumber :value="meta.score" suffix=" pts" />
                </span>
              </div>
              <div class="flex items-end justify-between">
                <span class="font-mono text-5xl sm:text-7xl font-medium tracking-tight text-ink-muted/25 select-none leading-none">
                  {{ accent.label }}
                </span>
                <span v-if="meta.author" class="type-meta">
                  @{{ meta.author }}
                </span>
              </div>
            </div>
          </div>

          <div class="max-w-2xl mx-auto px-5 sm:px-8 py-8 sm:py-10">
            <div
              :class="['reader-stage flex flex-wrap items-center gap-x-2 gap-y-1 type-meta mb-3', contentReady ? 'is-ready' : '']"
              style="--stage-delay: 0ms"
            >
              <time :datetime="post.created_at">{{ formatShortDate(post.created_at) }}</time>
              <span aria-hidden="true">·</span>
              <span>{{ formatRelativeDate(post.created_at, nowMs) }}</span>
              <template v-if="meta.author">
                <span aria-hidden="true">·</span>
                <span>by {{ meta.author }}</span>
              </template>
            </div>

            <h2
              :id="`reader-title-${post.slug}`"
              :class="['reader-stage text-2xl sm:text-3xl font-medium tracking-tight text-ink leading-tight mb-4', contentReady ? 'is-ready' : '']"
              style="--stage-delay: 40ms"
            >
              {{ meta.cleanTitle }}
            </h2>

            <div
              :class="['reader-stage flex flex-wrap gap-1.5 mb-7', contentReady ? 'is-ready' : '']"
              style="--stage-delay: 80ms"
            >
              <span v-for="tag in displayTags" :key="tag" class="ds-chip">
                {{ tag }}
              </span>
            </div>

            <div
              :class="['reader-stage', contentReady ? 'is-ready' : '']"
              style="--stage-delay: 120ms"
            >
              <div v-if="loadingContent" class="space-y-3 py-4">
                <div class="h-4 w-full rounded bg-surface-sunken" />
                <div class="h-4 w-11/12 rounded bg-surface-sunken" />
                <div class="h-4 w-4/5 rounded bg-surface-sunken" />
                <div class="h-4 w-full rounded bg-surface-sunken mt-5" />
                <div class="h-4 w-3/4 rounded bg-surface-sunken" />
                <div class="h-28 w-full rounded-xl bg-surface-sunken mt-6" />
              </div>

              <div
                v-else-if="fetchError"
                class="rounded-xl border border-line bg-surface-sunken p-6 text-center"
              >
                <p class="text-sm text-ink-secondary mb-4">
                  {{ meta.cleanDescription }}
                </p>
                <NuxtLink
                  :to="`/posts/${post.slug}`"
                  class="ds-btn-primary"
                  @click="lockScroll(false)"
                >
                  Open full article
                </NuxtLink>
              </div>

              <div
                v-else-if="fullPost?.content"
                class="prose prose-base sm:prose-lg dark:prose-invert max-w-none prose-a:text-accent reader-prose"
                v-html="fullPost.content"
              />

              <p v-else class="text-base leading-relaxed text-ink-secondary">
                {{ meta.cleanDescription }}
              </p>
            </div>

            <div class="mt-10 pt-6 border-t border-line flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                class="inline-flex items-center gap-2 text-xs font-mono text-ink-muted hover:text-ink transition-colors duration-150 ease-out cursor-pointer"
                @click="requestClose"
              >
                <span>← Back to posts</span>
                <kbd class="px-1.5 py-0.5 rounded border border-line-strong text-[11px]">Esc</kbd>
              </button>

              <NuxtLink
                :to="`/posts/${post.slug}`"
                class="ds-btn-primary min-h-[36px] h-9 px-4 text-xs"
                @click="lockScroll(false)"
              >
                <span>Open permalink</span>
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
.reader-stage {
  opacity: 0;
  transform: translateY(8px);
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: var(--stage-delay, 0ms);
}

.reader-stage.is-ready {
  opacity: 1;
  transform: translateY(0);
}

.reader-prose :deep(img) {
  border-radius: 0.75rem;
  max-width: 100%;
  height: auto;
}
.reader-prose :deep(picture) {
  display: block;
  max-width: 100%;
}
.reader-prose :deep(pre) {
  max-width: 100%;
  overflow-x: auto;
  border-radius: 0.75rem;
  background: #19191b;
  color: #ededed;
  border: 1px solid #28282a;
  padding: 1rem 1.25rem;
}
.reader-prose :deep(blockquote) {
  border-left-color: rgb(var(--color-accent));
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
}
</style>
