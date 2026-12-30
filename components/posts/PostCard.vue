<script setup lang="ts">
import {
  formatRelativeDate,
  formatShortDate,
  formatTagLabel,
  getCoverAccent,
  getDisplayTags,
  parsePostMeta,
  type PostSummary,
} from '~/utils/post-format'

const props = withDefaults(defineProps<{
  post: PostSummary
  variant?: 'featured' | 'grid' | 'list'
  index?: number
  isBookmarked?: boolean
  isKeyboardActive?: boolean
  isExpanded?: boolean
  nowMs?: number
}>(), {
  variant: 'grid',
  index: 0,
  isBookmarked: false,
  isKeyboardActive: false,
  isExpanded: false,
  nowMs: () => Date.now(),
})

const emit = defineEmits<{
  (e: 'select-tag', tag: string): void
  (e: 'toggle-bookmark', slug: string): void
  (e: 'copied', title: string): void
  (e: 'open-layer', payload: { post: PostSummary; rect: DOMRect | null }): void
}>()

const meta = computed(() => parsePostMeta(props.post))
const accent = computed(() => getCoverAccent(props.post))
const displayTags = computed(() => getDisplayTags(props.post.tags))
const shortDate = computed(() => formatShortDate(props.post.created_at))
const relativeDate = computed(() => formatRelativeDate(props.post.created_at, props.nowMs))

const imageFailed = ref(false)
const copied = ref(false)
const bookmarkPulse = ref(false)

const thumbnailUrl = computed(() => {
  if (imageFailed.value) return null
  return props.post.thumbnail?.[0]?.url || null
})

watch(() => props.post.slug, () => {
  imageFailed.value = false
})

// Cursor-tracked radial spotlight (GPU-friendly CSS custom properties, rAF throttled)
const cardEl = ref<HTMLElement | null>(null)
const spotlightX = ref('50%')
const spotlightY = ref('50%')
const isHovered = ref(false)
let rafId: number | null = null
let lastEvent: PointerEvent | null = null

function updateSpotlight() {
  rafId = null
  if (!lastEvent || !cardEl.value) return
  const rect = cardEl.value.getBoundingClientRect()
  spotlightX.value = `${lastEvent.clientX - rect.left}px`
  spotlightY.value = `${lastEvent.clientY - rect.top}px`
}

function handlePointerMove(event: PointerEvent) {
  if (event.pointerType !== 'mouse') return
  lastEvent = event
  if (!isHovered.value) isHovered.value = true
  if (rafId === null && import.meta.client) {
    rafId = window.requestAnimationFrame(updateSpotlight)
  }
}

function handlePointerLeave() {
  isHovered.value = false
  if (rafId !== null && import.meta.client) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
}

function handleOpenLink(event: MouseEvent) {
  // Preserve native behavior for cmd/ctrl/shift/alt/middle-click
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return
  }
  event.preventDefault()
  event.stopPropagation()
  const rect = cardEl.value?.getBoundingClientRect() ?? null
  emit('open-layer', { post: props.post, rect })
}

function handleCardClick(event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return
  }
  const target = event.target as HTMLElement | null
  if (target?.closest('button, a')) return
  const rect = cardEl.value?.getBoundingClientRect() ?? null
  emit('open-layer', { post: props.post, rect })
}

function onToggleBookmark() {
  bookmarkPulse.value = false
  nextTick(() => {
    bookmarkPulse.value = true
    window.setTimeout(() => { bookmarkPulse.value = false }, 420)
  })
  emit('toggle-bookmark', props.post.slug)
}

let copyTimer: number | null = null
async function onCopyLink() {
  if (!import.meta.client) return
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
  emit('copied', meta.value.cleanTitle)
  if (copyTimer) window.clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => { copied.value = false }, 1800)
}

onBeforeUnmount(() => {
  if (rafId !== null && import.meta.client) window.cancelAnimationFrame(rafId)
  if (copyTimer) window.clearTimeout(copyTimer)
})

const spotlightStyle = computed(() => ({
  '--mx': spotlightX.value,
  '--my': spotlightY.value,
  '--spot-color': accent.value.glowColor,
  '--stagger': `${Math.min(props.index, 11) * 42}ms`,
}))
</script>

<template>
  <!-- ── FEATURED LEAD STORY ─────────────────────────────────────── -->
  <article
    v-if="variant === 'featured'"
    ref="cardEl"
    :data-post-slug="post.slug"
    :data-card-slug="post.slug"
    :data-flip-id="post.slug"
    :style="spotlightStyle"
    :class="[
      'post-card group relative overflow-hidden rounded-3xl border bg-white/90 dark:bg-slate-900/80 backdrop-blur-sm transition-all duration-300 ease-out cursor-pointer',
      isExpanded ? 'opacity-25 scale-[0.985]' : 'opacity-100',
      isKeyboardActive
        ? 'border-indigo-500 ring-2 ring-indigo-500/30 shadow-xl shadow-indigo-500/10'
        : 'border-slate-200/90 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-2xl hover:shadow-slate-900/10 dark:hover:shadow-black/40',
    ]"
    @click="handleCardClick"
    @pointermove="handlePointerMove"
    @pointerleave="handlePointerLeave"
  >
    <div
      class="spotlight-overlay pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
      :class="isHovered ? 'opacity-100' : 'opacity-0'"
      aria-hidden="true"
    />

    <div class="relative z-10 grid md:grid-cols-12 gap-0">
      <!-- Media column -->
      <a
        :href="`/posts/${post.slug}`"
        class="relative md:col-span-7 block overflow-hidden bg-slate-100 dark:bg-slate-800/80 aspect-[16/10] md:aspect-auto md:min-h-[340px]"
        tabindex="-1"
        aria-hidden="true"
        @click="handleOpenLink"
      >
        <img
          v-if="thumbnailUrl"
          :src="thumbnailUrl"
          :alt="meta.cleanTitle"
          loading="eager"
          decoding="async"
          class="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          @error="imageFailed = true"
        />
        <div
          v-else
          :class="['h-full w-full bg-gradient-to-br relative flex flex-col justify-between p-6 sm:p-8', accent.bgClass]"
        >
          <div class="blueprint-grid absolute inset-0 opacity-40 dark:opacity-25" aria-hidden="true" />
          <div class="relative flex items-center justify-between gap-2">
            <span class="font-mono text-xs tracking-[0.2em] uppercase text-slate-600 dark:text-slate-300 font-semibold">
              {{ meta.sourceLabel }}
            </span>
            <span
              v-if="meta.score !== null"
              class="inline-flex items-center gap-1 rounded-full bg-white/80 dark:bg-slate-900/75 border border-amber-500/30 px-3 py-1 font-mono text-xs font-semibold text-amber-700 dark:text-amber-300 shadow-sm tabular-nums"
            >
              <svg class="w-3 h-3" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                <path d="M6 2L11 10H1L6 2Z" />
              </svg>
              <PostsRollingNumber :value="meta.score" suffix=" pts" :roll-on-mount="true" />
            </span>
          </div>
          <div class="relative">
            <span class="font-mono text-6xl sm:text-7xl font-bold tracking-tighter text-slate-900/10 dark:text-white/15 select-none block leading-none mb-2">
              {{ accent.label }}
            </span>
            <p class="font-mono text-xs text-slate-600 dark:text-slate-400 truncate">
              /{{ post.slug }}
            </p>
          </div>
        </div>

        <div
          v-if="thumbnailUrl"
          class="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity duration-500"
          aria-hidden="true"
        />
      </a>

      <!-- Editorial copy column -->
      <div class="md:col-span-5 flex flex-col justify-between p-6 sm:p-8">
        <div>
          <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs font-mono text-slate-500 dark:text-slate-400 mb-4">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-950 px-2.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider">
              <span class="h-1.5 w-1.5 rounded-full bg-emerald-400 dark:bg-emerald-600" aria-hidden="true" />
              Latest
            </span>
            <span :class="['inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium', accent.badgeClass]">
              {{ meta.sourceLabel }}
            </span>
            <time :datetime="post.created_at" class="tabular-nums">{{ shortDate }}</time>
            <span aria-hidden="true">·</span>
            <span class="tabular-nums">{{ relativeDate }}</span>
          </div>

          <h2 class="text-2xl sm:text-[1.7rem] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.2] mb-3">
            <a
              :href="`/posts/${post.slug}`"
              class="focus:outline-none focus-visible:underline decoration-indigo-500 decoration-2 underline-offset-4 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors"
              @click="handleOpenLink"
            >
              {{ meta.cleanTitle }}
            </a>
          </h2>

          <p class="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3 mb-5">
            {{ meta.cleanDescription }}
          </p>

          <div class="flex flex-wrap gap-1.5 mb-6">
            <button
              v-for="tag in displayTags"
              :key="tag"
              type="button"
              class="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 text-[11px] font-mono font-medium text-slate-600 dark:text-slate-300 hover:border-indigo-400/60 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/50 transition-colors cursor-pointer"
              @click.stop="emit('select-tag', tag)"
            >
              #{{ tag }}
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800/90">
          <a
            :href="`/posts/${post.slug}`"
            class="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors"
            @click="handleOpenLink"
          >
            Read dispatch
            <svg
              class="w-4 h-4 arrow-spring"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M7 17L17 7" />
              <path d="M7 7h10v10" />
            </svg>
          </a>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              :aria-label="copied ? 'Link copied' : `Copy link to ${meta.cleanTitle}`"
              :class="[
                'morph-copy h-8 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-mono cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 overflow-hidden',
                copied
                  ? 'px-2.5 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'px-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent',
              ]"
              @click.stop="onCopyLink"
            >
              <svg v-if="!copied" class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              <svg v-else class="w-3.5 h-3.5 shrink-0 check-draw" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span v-if="copied" class="font-medium whitespace-nowrap">Copied</span>
            </button>

            <button
              type="button"
              :aria-pressed="isBookmarked"
              :aria-label="isBookmarked ? `Remove ${meta.cleanTitle} from saved` : `Save ${meta.cleanTitle} for later`"
              :class="[
                'relative h-8 w-8 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                isBookmarked
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800',
                bookmarkPulse ? 'bookmark-pop' : '',
              ]"
              @click.stop="onToggleBookmark"
            >
              <span v-if="bookmarkPulse" class="bookmark-ring" aria-hidden="true" />
              <svg class="w-4 h-4 relative z-10" viewBox="0 0 24 24" :fill="isBookmarked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  </article>

  <!-- ── COMPACT EDITORIAL INDEX ROW (LIST VIEW) ─────────────────── -->
  <article
    v-else-if="variant === 'list'"
    ref="cardEl"
    :data-post-slug="post.slug"
    :data-card-slug="post.slug"
    :data-flip-id="post.slug"
    :style="spotlightStyle"
    :class="[
      'post-card group relative rounded-2xl border px-4 sm:px-5 py-4 bg-white/85 dark:bg-slate-900/65 backdrop-blur-sm transition-all duration-200 ease-out overflow-hidden cursor-pointer',
      isExpanded ? 'opacity-25 scale-[0.985]' : 'opacity-100',
      isKeyboardActive
        ? 'border-indigo-500 ring-2 ring-indigo-500/25 shadow-md'
        : 'border-slate-200/80 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md',
    ]"
    @click="handleCardClick"
    @pointermove="handlePointerMove"
    @pointerleave="handlePointerLeave"
  >
    <div
      class="spotlight-overlay pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
      :class="isHovered ? 'opacity-100' : 'opacity-0'"
      aria-hidden="true"
    />

    <div class="relative z-10 flex items-start sm:items-center gap-4">
      <a
        :href="`/posts/${post.slug}`"
        class="hidden sm:flex shrink-0 w-16 h-12 rounded-xl overflow-hidden border border-slate-200/70 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 items-center justify-center"
        tabindex="-1"
        aria-hidden="true"
        @click="handleOpenLink"
      >
        <img
          v-if="thumbnailUrl"
          :src="thumbnailUrl"
          :alt="meta.cleanTitle"
          loading="lazy"
          decoding="async"
          class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
          @error="imageFailed = true"
        />
        <span v-else class="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
          <PostsRollingNumber v-if="meta.score !== null" :value="meta.score" prefix="▲" />
          <template v-else>{{ String(index + 1).padStart(2, '0') }}</template>
        </span>
      </a>

      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-1">
          <time :datetime="post.created_at" class="tabular-nums">{{ shortDate }}</time>
          <span aria-hidden="true">·</span>
          <span :class="['font-semibold', meta.isHackerNews ? 'text-amber-600 dark:text-amber-400' : 'text-indigo-600 dark:text-indigo-400']">
            {{ formatTagLabel(post.tags?.[0] || meta.sourceLabel) }}
          </span>
          <span v-if="meta.score !== null" class="sm:hidden text-amber-600 dark:text-amber-400 tabular-nums">
            <PostsRollingNumber :value="meta.score" prefix="▲ " />
          </span>
          <span v-if="meta.author" class="hidden md:inline text-slate-400 dark:text-slate-500">
            by {{ meta.author }}
          </span>
        </div>

        <h3 class="text-base sm:text-[17px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-snug truncate sm:whitespace-normal">
          <a
            :href="`/posts/${post.slug}`"
            class="focus:outline-none focus-visible:underline decoration-indigo-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors"
            @click="handleOpenLink"
          >
            {{ meta.cleanTitle }}
          </a>
        </h3>

        <p class="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 line-clamp-1">
          {{ meta.cleanDescription }}
        </p>
      </div>

      <div class="flex items-center gap-1 shrink-0 self-center">
        <button
          type="button"
          :aria-label="copied ? 'Link copied' : `Copy link to ${meta.cleanTitle}`"
          :class="[
            'hidden sm:inline-flex h-8 rounded-lg items-center justify-center gap-1 text-xs font-mono cursor-pointer morph-copy overflow-hidden',
            copied
              ? 'px-2 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'w-8 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800',
          ]"
          @click.stop="onCopyLink"
        >
          <svg v-if="!copied" class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
          <svg v-else class="w-3.5 h-3.5 shrink-0 check-draw" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </button>

        <button
          type="button"
          :aria-pressed="isBookmarked"
          :aria-label="isBookmarked ? `Remove ${meta.cleanTitle} from saved` : `Save ${meta.cleanTitle} for later`"
          :class="[
            'relative h-8 w-8 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer',
            isBookmarked
              ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60'
              : 'text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800',
            bookmarkPulse ? 'bookmark-pop' : '',
          ]"
          @click.stop="onToggleBookmark"
        >
          <span v-if="bookmarkPulse" class="bookmark-ring" aria-hidden="true" />
          <svg class="w-4 h-4 relative z-10" viewBox="0 0 24 24" :fill="isBookmarked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
        </button>

        <a
          :href="`/posts/${post.slug}`"
          :aria-label="`Open ${meta.cleanTitle}`"
          class="hidden sm:inline-flex h-8 w-8 rounded-lg items-center justify-center text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-all"
          @click="handleOpenLink"
        >
          <svg
            class="w-4 h-4 arrow-spring"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M7 17L17 7" />
            <path d="M7 7h10v10" />
          </svg>
        </a>
      </div>
    </div>
  </article>

  <!-- ── BENTO / EDITORIAL GRID CARD ─────────────────────────────── -->
  <article
    v-else
    ref="cardEl"
    :data-post-slug="post.slug"
    :data-card-slug="post.slug"
    :data-flip-id="post.slug"
    :style="spotlightStyle"
    :class="[
      'post-card group relative flex flex-col overflow-hidden rounded-2xl border bg-white/90 dark:bg-slate-900/75 backdrop-blur-sm card-lift-spring cursor-pointer',
      isExpanded ? 'opacity-25 scale-[0.97]' : 'opacity-100',
      isKeyboardActive
        ? 'border-indigo-500 ring-2 ring-indigo-500/30 shadow-lg shadow-indigo-500/10'
        : 'border-slate-200/85 dark:border-slate-800/85 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-xl hover:shadow-slate-900/10 dark:hover:shadow-black/35',
    ]"
    @click="handleCardClick"
    @pointermove="handlePointerMove"
    @pointerleave="handlePointerLeave"
  >
    <div
      class="spotlight-overlay pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
      :class="isHovered ? 'opacity-100' : 'opacity-0'"
      aria-hidden="true"
    />

    <!-- Media frame -->
    <a
      :href="`/posts/${post.slug}`"
      class="relative z-10 block aspect-[16/9] overflow-hidden bg-slate-100 dark:bg-slate-800/80 border-b border-slate-100 dark:border-slate-800/80"
      tabindex="-1"
      aria-hidden="true"
      @click="handleOpenLink"
    >
      <img
        v-if="thumbnailUrl"
        :src="thumbnailUrl"
        :alt="meta.cleanTitle"
        loading="lazy"
        decoding="async"
        class="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.05]"
        @error="imageFailed = true"
      />
      <div
        v-else
        :class="['h-full w-full bg-gradient-to-br relative flex flex-col justify-between p-5', accent.bgClass]"
      >
        <div class="blueprint-grid absolute inset-0 opacity-40 dark:opacity-25" aria-hidden="true" />
        <div class="relative flex items-center justify-between">
          <span class="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-600 dark:text-slate-300">
            {{ meta.sourceLabel }}
          </span>
          <span
            v-if="meta.score !== null"
            class="inline-flex items-center gap-1 rounded-full bg-white/85 dark:bg-slate-900/75 border border-amber-500/30 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums"
          >
            <svg class="w-2.5 h-2.5" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
              <path d="M6 2L11 10H1L6 2Z" />
            </svg>
            <PostsRollingNumber :value="meta.score" :roll-on-mount="true" />
          </span>
        </div>
        <div class="relative flex items-end justify-between gap-2">
          <span class="font-mono text-4xl font-bold tracking-tighter text-slate-900/10 dark:text-white/15 select-none leading-none">
            {{ accent.label }}
          </span>
          <span class="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[65%]">
            {{ meta.author ? `@${meta.author}` : `/${post.slug.slice(0, 22)}` }}
          </span>
        </div>
      </div>

      <span
        class="pointer-events-none absolute top-3 right-3 h-7 w-7 rounded-full bg-slate-950/65 dark:bg-slate-950/80 text-white backdrop-blur-md flex items-center justify-center opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 badge-spring"
        aria-hidden="true"
      >
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M7 17L17 7" />
          <path d="M7 7h10v10" />
        </svg>
      </span>
    </a>

    <!-- Body -->
    <div class="relative z-10 flex flex-col flex-1 p-5">
      <div class="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-2.5">
        <time :datetime="post.created_at" class="tabular-nums">{{ shortDate }}</time>
        <span class="tabular-nums text-slate-400 dark:text-slate-500">{{ relativeDate }}</span>
      </div>

      <h3 class="text-[1.08rem] font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-snug mb-2 line-clamp-2">
        <a
          :href="`/posts/${post.slug}`"
          class="focus:outline-none focus-visible:underline decoration-indigo-500 decoration-2 underline-offset-4 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors"
          @click="handleOpenLink"
        >
          {{ meta.cleanTitle }}
        </a>
      </h3>

      <p class="text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 mb-4">
        {{ meta.cleanDescription }}
      </p>

      <!-- Footer -->
      <div class="mt-auto pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
        <div class="flex flex-wrap gap-1 min-w-0">
          <button
            v-for="tag in displayTags.slice(0, 2)"
            :key="tag"
            type="button"
            class="inline-flex items-center rounded-md border border-slate-200/80 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 hover:border-indigo-400/60 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors cursor-pointer whitespace-nowrap"
            @click.stop="emit('select-tag', tag)"
          >
            #{{ tag }}
          </button>
        </div>

        <div class="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            :aria-label="copied ? 'Link copied' : `Copy link to ${meta.cleanTitle}`"
            :class="[
              'h-7 rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 morph-copy overflow-hidden',
              copied
                ? 'px-2 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono'
                : 'w-7 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800',
            ]"
            @click.stop="onCopyLink"
          >
            <svg v-if="!copied" class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
            <svg v-else class="w-3 h-3 shrink-0 check-draw" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </button>

          <button
            type="button"
            :aria-pressed="isBookmarked"
            :aria-label="isBookmarked ? `Remove ${meta.cleanTitle} from saved` : `Save ${meta.cleanTitle} for later`"
            :class="[
              'relative h-7 w-7 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
              isBookmarked
                ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60'
                : 'text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800',
              bookmarkPulse ? 'bookmark-pop' : '',
            ]"
            @click.stop="onToggleBookmark"
          >
            <span v-if="bookmarkPulse" class="bookmark-ring" aria-hidden="true" />
            <svg class="w-3.5 h-3.5 relative z-10" viewBox="0 0 24 24" :fill="isBookmarked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.post-card {
  animation: card-enter 440ms cubic-bezier(0.22, 1.15, 0.36, 1) var(--stagger, 0ms) both;
}

.card-lift-spring {
  transition:
    transform 340ms cubic-bezier(0.34, 1.36, 0.64, 1),
    box-shadow 280ms ease,
    border-color 220ms ease,
    opacity 220ms ease;
}

.card-lift-spring:hover {
  transform: translateY(-4px);
}

.arrow-spring {
  transition: transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.group:hover .arrow-spring {
  transform: translate(3px, -2px);
}

.badge-spring {
  transition:
    opacity 200ms ease,
    transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.morph-copy {
  transition:
    padding 240ms cubic-bezier(0.2, 0.9, 0.25, 1),
    background-color 220ms ease,
    border-color 220ms ease,
    color 200ms ease;
}

.spotlight-overlay {
  background: radial-gradient(
    420px circle at var(--mx, 50%) var(--my, 50%),
    var(--spot-color, rgba(99, 102, 241, 0.16)),
    transparent 65%
  );
}

.blueprint-grid {
  background-image: radial-gradient(currentColor 1px, transparent 1px);
  background-size: 18px 18px;
  color: rgba(100, 116, 139, 0.35);
}

.bookmark-pop {
  animation: bookmark-bounce 400ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.bookmark-ring {
  position: absolute;
  inset: -2px;
  border-radius: 0.6rem;
  border: 2px solid rgb(99 102 241);
  animation: ring-burst 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  pointer-events: none;
}

.check-draw {
  stroke-dasharray: 24;
  stroke-dashoffset: 24;
  animation: draw-check 260ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes card-enter {
  from {
    opacity: 0;
    transform: translateY(16px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes bookmark-bounce {
  0% { transform: scale(1); }
  38% { transform: scale(1.32); }
  72% { transform: scale(0.9); }
  100% { transform: scale(1); }
}

@keyframes ring-burst {
  from { opacity: 0.72; transform: scale(0.85); }
  to { opacity: 0; transform: scale(1.55); }
}

@keyframes draw-check {
  to { stroke-dashoffset: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .post-card,
  .bookmark-pop,
  .bookmark-ring,
  .check-draw {
    animation: none;
  }
  .card-lift-spring,
  .arrow-spring,
  .badge-spring,
  .morph-copy {
    transition: none;
  }
  .card-lift-spring:hover {
    transform: none;
  }
  .group:hover .arrow-spring {
    transform: none;
  }
  .check-draw {
    stroke-dashoffset: 0;
  }
  .spotlight-overlay {
    display: none;
  }
}
</style>
