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
const cardEl = ref<HTMLElement | null>(null)

const thumbnailUrl = computed(() => {
  if (imageFailed.value) return null
  return props.post.thumbnail?.[0]?.url || null
})

watch(() => props.post.slug, () => {
  imageFailed.value = false
})

function handleOpenLink(event: MouseEvent) {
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
  if (copyTimer) window.clearTimeout(copyTimer)
})
</script>

<template>
  <!-- ── Featured lead story ─────────────────────────────────────── -->
  <article
    v-if="variant === 'featured'"
    ref="cardEl"
    :data-post-slug="post.slug"
    :data-card-slug="post.slug"
    :data-flip-id="post.slug"
    :class="[
      'ds-card ds-card-interactive group relative overflow-hidden cursor-pointer',
      isExpanded ? 'opacity-40' : 'opacity-100',
      isKeyboardActive ? 'border-accent ring-1 ring-accent' : '',
    ]"
    @click="handleCardClick"
  >
    <div class="grid md:grid-cols-12 gap-0">
      <a
        :href="`/posts/${post.slug}`"
        class="relative md:col-span-7 block overflow-hidden bg-surface-sunken border-b md:border-b-0 md:border-r border-line aspect-[16/10] md:aspect-auto md:min-h-[320px]"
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
          class="h-full w-full object-cover object-center"
          @error="imageFailed = true"
        />
        <div
          v-else
          class="h-full w-full bg-surface-sunken flex flex-col justify-between p-6 sm:p-8"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="type-meta text-ink-secondary">{{ meta.sourceLabel }}</span>
            <span v-if="meta.score !== null" class="type-meta text-ink-muted">
              <PostsRollingNumber :value="meta.score" suffix=" pts" />
            </span>
          </div>
          <div>
            <span class="font-mono text-5xl sm:text-6xl font-medium tracking-tight text-ink-muted/25 select-none block leading-none mb-2">
              {{ accent.label }}
            </span>
            <p class="type-meta truncate">/{{ post.slug }}</p>
          </div>
        </div>
      </a>

      <div class="md:col-span-5 flex flex-col justify-between p-6">
        <div>
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1 type-meta mb-3">
            <span class="ds-chip text-ink">Latest</span>
            <span class="text-ink-secondary">{{ meta.sourceLabel }}</span>
            <span aria-hidden="true">·</span>
            <time :datetime="post.created_at">{{ shortDate }}</time>
            <span aria-hidden="true">·</span>
            <span>{{ relativeDate }}</span>
          </div>

          <h2 class="text-xl sm:text-2xl font-medium tracking-tight text-ink leading-snug mb-3">
            <a
              :href="`/posts/${post.slug}`"
              class="focus:outline-none focus-visible:underline group-hover:text-accent transition-colors duration-150 ease-out"
              @click="handleOpenLink"
            >
              {{ meta.cleanTitle }}
            </a>
          </h2>

          <p class="text-sm leading-relaxed text-ink-secondary line-clamp-3 mb-5">
            {{ meta.cleanDescription }}
          </p>

          <div class="flex flex-wrap gap-1.5 mb-6">
            <button
              v-for="tag in displayTags"
              :key="tag"
              type="button"
              class="ds-chip hover:border-line-strong hover:text-ink cursor-pointer"
              @click.stop="emit('select-tag', tag)"
            >
              {{ tag }}
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between pt-4 border-t border-line">
          <a
            :href="`/posts/${post.slug}`"
            class="inline-flex items-center gap-1.5 text-sm font-medium text-ink group-hover:text-accent transition-colors duration-150 ease-out"
            @click="handleOpenLink"
          >
            <span>Read post</span>
            <svg class="w-4 h-4 ds-arrow-nudge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M7 17L17 7" />
              <path d="M7 7h10v10" />
            </svg>
          </a>

          <div class="flex items-center gap-1">
            <button
              type="button"
              :aria-label="copied ? 'Link copied' : `Copy link to ${meta.cleanTitle}`"
              :class="[
                'h-8 rounded-md inline-flex items-center justify-center gap-1 text-xs font-mono cursor-pointer transition-colors duration-150 ease-out',
                copied
                  ? 'px-2 bg-surface-sunken text-success'
                  : 'w-8 text-ink-muted hover:text-ink hover:bg-surface-sunken',
              ]"
              @click.stop="onCopyLink"
            >
              <svg v-if="!copied" class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              <svg v-else class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span v-if="copied" class="whitespace-nowrap">Copied</span>
            </button>

            <button
              type="button"
              :aria-pressed="isBookmarked"
              :aria-label="isBookmarked ? `Remove ${meta.cleanTitle} from saved` : `Save ${meta.cleanTitle} for later`"
              :class="[
                'h-8 w-8 rounded-md inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer',
                isBookmarked ? 'text-accent bg-surface-sunken' : 'text-ink-muted hover:text-ink hover:bg-surface-sunken',
              ]"
              @click.stop="onToggleBookmark"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" :fill="isBookmarked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  </article>

  <!-- ── Compact index row (list view) ───────────────────────────── -->
  <article
    v-else-if="variant === 'list'"
    ref="cardEl"
    :data-post-slug="post.slug"
    :data-card-slug="post.slug"
    :data-flip-id="post.slug"
    :class="[
      'ds-card ds-card-interactive group relative px-4 sm:px-5 py-4 cursor-pointer',
      isExpanded ? 'opacity-40' : 'opacity-100',
      isKeyboardActive ? 'border-accent ring-1 ring-accent' : '',
    ]"
    @click="handleCardClick"
  >
    <div class="flex items-start sm:items-center gap-4">
      <a
        :href="`/posts/${post.slug}`"
        class="hidden sm:flex shrink-0 w-16 h-12 rounded-md overflow-hidden border border-line bg-surface-sunken items-center justify-center"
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
          class="h-full w-full object-cover"
          @error="imageFailed = true"
        />
        <span v-else class="font-mono text-xs text-ink-muted tabular-nums">
          <PostsRollingNumber v-if="meta.score !== null" :value="meta.score" />
          <template v-else>{{ String(index + 1).padStart(2, '0') }}</template>
        </span>
      </a>

      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 type-meta mb-1">
          <time :datetime="post.created_at">{{ shortDate }}</time>
          <span aria-hidden="true">·</span>
          <span class="text-ink-secondary">{{ formatTagLabel(post.tags?.[0] || meta.sourceLabel) }}</span>
          <span v-if="meta.score !== null" class="sm:hidden">
            · <PostsRollingNumber :value="meta.score" suffix=" pts" />
          </span>
          <span v-if="meta.author" class="hidden md:inline">by {{ meta.author }}</span>
        </div>

        <h3 class="text-base font-medium tracking-normal text-ink leading-snug truncate sm:whitespace-normal">
          <a
            :href="`/posts/${post.slug}`"
            class="focus:outline-none focus-visible:underline group-hover:text-accent transition-colors duration-150 ease-out"
            @click="handleOpenLink"
          >
            {{ meta.cleanTitle }}
          </a>
        </h3>

        <p class="mt-0.5 text-sm text-ink-secondary line-clamp-1">
          {{ meta.cleanDescription }}
        </p>
      </div>

      <div class="flex items-center gap-1 shrink-0 self-center">
        <button
          type="button"
          :aria-label="copied ? 'Link copied' : `Copy link to ${meta.cleanTitle}`"
          :class="[
            'hidden sm:inline-flex h-8 w-8 rounded-md items-center justify-center cursor-pointer transition-colors duration-150 ease-out',
            copied ? 'text-success bg-surface-sunken' : 'text-ink-muted hover:text-ink hover:bg-surface-sunken',
          ]"
          @click.stop="onCopyLink"
        >
          <svg v-if="!copied" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
          <svg v-else class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </button>

        <button
          type="button"
          :aria-pressed="isBookmarked"
          :aria-label="isBookmarked ? `Remove ${meta.cleanTitle} from saved` : `Save ${meta.cleanTitle} for later`"
          :class="[
            'h-8 w-8 rounded-md inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer',
            isBookmarked ? 'text-accent bg-surface-sunken' : 'text-ink-muted hover:text-ink hover:bg-surface-sunken',
          ]"
          @click.stop="onToggleBookmark"
        >
          <svg class="w-4 h-4" viewBox="0 0 24 24" :fill="isBookmarked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
        </button>

        <a
          :href="`/posts/${post.slug}`"
          :aria-label="`Open ${meta.cleanTitle}`"
          class="hidden sm:inline-flex h-8 w-8 rounded-md items-center justify-center text-ink-muted group-hover:text-accent transition-colors duration-150 ease-out"
          @click="handleOpenLink"
        >
          <svg class="w-4 h-4 ds-arrow-nudge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M7 17L17 7" />
            <path d="M7 7h10v10" />
          </svg>
        </a>
      </div>
    </div>
  </article>

  <!-- ── Grid card ───────────────────────────────────────────────── -->
  <article
    v-else
    ref="cardEl"
    :data-post-slug="post.slug"
    :data-card-slug="post.slug"
    :data-flip-id="post.slug"
    :class="[
      'ds-card ds-card-interactive group relative flex flex-col overflow-hidden cursor-pointer',
      isExpanded ? 'opacity-40' : 'opacity-100',
      isKeyboardActive ? 'border-accent ring-1 ring-accent' : '',
    ]"
    @click="handleCardClick"
  >
    <a
      :href="`/posts/${post.slug}`"
      class="relative block aspect-[16/9] overflow-hidden bg-surface-sunken border-b border-line"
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
        class="h-full w-full object-cover object-center"
        @error="imageFailed = true"
      />
      <div
        v-else
        class="h-full w-full bg-surface-sunken flex flex-col justify-between p-5"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="type-meta text-ink-secondary">{{ meta.sourceLabel }}</span>
          <span v-if="meta.score !== null" class="type-meta text-ink-muted">
            <PostsRollingNumber :value="meta.score" suffix=" pts" />
          </span>
        </div>
        <div class="flex items-end justify-between gap-2">
          <span class="font-mono text-3xl font-medium tracking-tight text-ink-muted/25 select-none leading-none">
            {{ accent.label }}
          </span>
          <span class="type-meta truncate max-w-[65%]">
            {{ meta.author ? `@${meta.author}` : `/${post.slug.slice(0, 22)}` }}
          </span>
        </div>
      </div>
    </a>

    <div class="flex flex-col flex-1 p-5">
      <div class="flex items-center justify-between gap-2 type-meta mb-2">
        <time :datetime="post.created_at">{{ shortDate }}</time>
        <span>{{ relativeDate }}</span>
      </div>

      <h3 class="type-h3 mb-2 line-clamp-2">
        <a
          :href="`/posts/${post.slug}`"
          class="focus:outline-none focus-visible:underline group-hover:text-accent transition-colors duration-150 ease-out"
          @click="handleOpenLink"
        >
          {{ meta.cleanTitle }}
        </a>
      </h3>

      <p class="text-sm text-ink-secondary leading-relaxed line-clamp-2 mb-4">
        {{ meta.cleanDescription }}
      </p>

      <div class="mt-auto pt-3 border-t border-line flex items-center justify-between gap-2">
        <div class="flex flex-wrap gap-1 min-w-0">
          <button
            v-for="tag in displayTags.slice(0, 2)"
            :key="tag"
            type="button"
            class="ds-chip hover:border-line-strong hover:text-ink cursor-pointer whitespace-nowrap"
            @click.stop="emit('select-tag', tag)"
          >
            {{ tag }}
          </button>
        </div>

        <div class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            :aria-label="copied ? 'Link copied' : `Copy link to ${meta.cleanTitle}`"
            :class="[
              'h-7 w-7 rounded-md inline-flex items-center justify-center cursor-pointer transition-colors duration-150 ease-out',
              copied ? 'text-success bg-surface-sunken' : 'text-ink-muted hover:text-ink hover:bg-surface-sunken',
            ]"
            @click.stop="onCopyLink"
          >
            <svg v-if="!copied" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
            <svg v-else class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </button>

          <button
            type="button"
            :aria-pressed="isBookmarked"
            :aria-label="isBookmarked ? `Remove ${meta.cleanTitle} from saved` : `Save ${meta.cleanTitle} for later`"
            :class="[
              'h-7 w-7 rounded-md inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer',
              isBookmarked ? 'text-accent bg-surface-sunken' : 'text-ink-muted hover:text-ink hover:bg-surface-sunken',
            ]"
            @click.stop="onToggleBookmark"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" :fill="isBookmarked ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  </article>
</template>
