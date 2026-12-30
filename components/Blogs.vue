<script setup lang="ts">
import {
  formatRelativeDate,
  formatShortDate,
  getCoverAccent,
  getDisplayTags,
  parsePostMeta,
  type PostSummary,
} from '~/utils/post-format'

withDefaults(defineProps<{
  title?: string
  posts?: PostSummary[]
  loading?: boolean
}>(), {
  title: 'Latest dispatches',
  posts: () => [],
  loading: false,
})

const nowMs = useState<number>('home-blogs-now-ms', () => Date.now())
const failedImages = ref<Record<string, boolean>>({})
const readerPost = ref<PostSummary | null>(null)
const readerRect = ref<DOMRect | null>(null)
const bookmarkedSlugs = ref<string[]>([])

onMounted(() => {
  try {
    const raw = localStorage.getItem('pwijaya:posts:bookmarks')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) bookmarkedSlugs.value = parsed.filter(s => typeof s === 'string')
    }
  } catch { /* ignore */ }
})

function toggleBookmark(slug: string) {
  const exists = bookmarkedSlugs.value.includes(slug)
  bookmarkedSlugs.value = exists
    ? bookmarkedSlugs.value.filter(s => s !== slug)
    : [slug, ...bookmarkedSlugs.value]
  if (import.meta.client) {
    try { localStorage.setItem('pwijaya:posts:bookmarks', JSON.stringify(bookmarkedSlugs.value)) } catch { /* noop */ }
  }
}

function getThumb(post: PostSummary) {
  if (failedImages.value[post.slug]) return null
  return post.thumbnail?.[0]?.url || null
}

function openPostLayer(event: MouseEvent, post: PostSummary) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  const card = (event.currentTarget as HTMLElement)?.closest('[data-card-slug]') as HTMLElement | null
  readerRect.value = card?.getBoundingClientRect() ?? null
  readerPost.value = post
}
</script>

<template>
  <section class="ds-section">
    <!-- Section Header -->
    <div data-gsap="section-head" class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
      <div>
        <p class="type-eyebrow mb-2">Writing &amp; Curation</p>
        <h2 class="type-h2">{{ title }}</h2>
        <p class="text-xs font-mono text-ink-muted mt-1 md:hidden">Swipe horizontally →</p>
      </div>

      <NuxtLink to="/posts" class="ds-btn-ghost group self-start sm:self-auto px-0 sm:px-3">
        <span>View all dispatches</span>
        <svg class="w-4 h-4 ds-arrow-nudge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M7 17L17 7" />
          <path d="M7 7h10v10" />
        </svg>
      </NuxtLink>
    </div>

    <!-- Skeleton Loading State -->
    <div v-if="loading && !posts.length" class="flex overflow-x-auto snap-x snap-mandatory gap-4 -mx-4 px-4 pb-3 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:mx-0 md:px-0 md:pb-0 no-scrollbar">
      <div v-for="n in 3" :key="n" class="w-[82vw] shrink-0 snap-center md:w-auto">
        <SkeletonBlogCard />
      </div>
    </div>

    <!-- Scroll-snap Carousel on Mobile -> 3-col Grid on Desktop -->
    <div
      v-else-if="posts.length"
      data-gsap="stagger-grid"
      class="flex overflow-x-auto snap-x snap-mandatory gap-4 -mx-4 px-4 pb-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 md:overflow-visible md:mx-0 md:px-0 md:pb-0 no-scrollbar"
    >
      <article
        v-for="post in posts"
        :key="post.slug"
        data-gsap="stagger-card"
        :data-card-slug="post.slug"
        :class="[
          'ds-card ds-card-interactive group relative flex flex-col overflow-hidden w-[84vw] max-w-[340px] shrink-0 snap-center md:w-auto md:max-w-none cursor-pointer',
          readerPost?.slug === post.slug ? 'opacity-25 scale-[0.97]' : 'opacity-100',
        ]"
        @click="(e) => { if (!(e.target as HTMLElement)?.closest('a,button')) openPostLayer(e, post) }"
      >
        <div class="relative aspect-[16/9] overflow-hidden bg-surface-sunken border-b border-line/80">
          <img
            v-if="getThumb(post)"
            :src="getThumb(post)!"
            :alt="parsePostMeta(post).cleanTitle"
            loading="lazy"
            class="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.05]"
            @error="failedImages[post.slug] = true"
          />
          <div
            v-else
            :class="['h-full w-full bg-gradient-to-br relative flex flex-col justify-between p-5', getCoverAccent(post).bgClass]"
          >
            <div class="flex items-center justify-between">
              <span class="type-meta uppercase tracking-[0.14em] font-semibold text-ink-secondary">
                {{ parsePostMeta(post).sourceLabel }}
              </span>
              <span
                v-if="parsePostMeta(post).score !== null"
                class="inline-flex items-center gap-1 rounded-full bg-surface/85 border border-warning/30 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-warning tabular-nums"
              >
                <PostsRollingNumber :value="parsePostMeta(post).score!" prefix="▲ " :roll-on-mount="true" />
              </span>
            </div>
            <span class="font-mono text-4xl font-bold tracking-tighter text-ink/10 select-none leading-none">
              {{ getCoverAccent(post).label }}
            </span>
          </div>
        </div>

        <div class="flex flex-col flex-1 p-5 sm:p-6">
          <div class="flex items-center justify-between gap-2 type-meta mb-2.5">
            <time :datetime="post.created_at">{{ formatShortDate(post.created_at) }}</time>
            <span>{{ formatRelativeDate(post.created_at, nowMs) }}</span>
          </div>

          <h3 class="type-h3 mb-2 line-clamp-2 group-hover:text-accent transition-colors">
            <a
              :href="`/posts/${post.slug}`"
              class="after:absolute after:inset-0 focus:outline-none"
              @click="(e) => openPostLayer(e, post)"
            >
              {{ parsePostMeta(post).cleanTitle }}
            </a>
          </h3>

          <p class="text-sm leading-relaxed text-ink-secondary line-clamp-2 mb-4">
            {{ parsePostMeta(post).cleanDescription }}
          </p>

          <div class="mt-auto pt-3.5 border-t border-line/70 flex items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1 min-w-0">
              <span v-for="tag in getDisplayTags(post.tags).slice(0, 2)" :key="tag" class="ds-chip">
                #{{ tag }}
              </span>
            </div>
            <svg class="w-4 h-4 shrink-0 text-ink-muted group-hover:text-accent ds-arrow-nudge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M7 17L17 7" />
              <path d="M7 7h10v10" />
            </svg>
          </div>
        </div>
      </article>
    </div>

    <!-- Shared-element growth reader layer right on homepage -->
    <PostsPostReaderLayer
      :post="readerPost"
      :source-rect="readerRect"
      :is-bookmarked="readerPost ? bookmarkedSlugs.includes(readerPost.slug) : false"
      :now-ms="nowMs"
      @close="readerPost = null"
      @closed="readerRect = null"
      @toggle-bookmark="toggleBookmark"
    />
  </section>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
</style>
