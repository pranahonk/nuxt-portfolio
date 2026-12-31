<script setup lang="ts">
import { onMounted, onBeforeUnmount, watch } from 'vue'
import { formatShortDate } from '~/utils/post-format'

const route = useRoute()
const nuxtApp = useNuxtApp()
const { data: post, pending, error } = await useFetch<any>(`/api/posts/${route.params.slug}`)

const readProgress = ref(0)
const copied = ref(false)

function goBack() {
  const prevPath = (nuxtApp as Record<string, unknown>).$prevPath
  const prev = typeof prevPath === 'function' ? (prevPath as () => string | null)() : null
  if (prev) window.history.back()
  else navigateTo('/posts')
}

function handleScroll() {
  if (!import.meta.client) return
  const max = document.documentElement.scrollHeight - window.innerHeight
  readProgress.value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
}

function scrollToTop() {
  if (!import.meta.client) return
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function copyShareLink() {
  if (!import.meta.client) return
  const url = window.location.href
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
  window.setTimeout(() => { copied.value = false }, 1800)
}

const setupContentImageHandlers = () => {
  const contentEl = document.querySelector('.prose')
  if (contentEl) {
    const images = contentEl.querySelectorAll('img')
    images.forEach((img) => {
      img.onerror = () => {
        // Missing evidence must not be replaced with an unrelated logo.
        if (img.dataset.researchEvidence === 'true') return
        const picture = img.closest('picture')
        if (picture) {
          picture.querySelectorAll('source').forEach(src => src.remove())
        }
        img.src = '/logo.png'
        img.classList.add('image-fallback')
      }
      img.classList.add('bg-surface-sunken')
    })
  }
}

onMounted(() => {
  setupContentImageHandlers()
  window.addEventListener('scroll', handleScroll, { passive: true })
  handleScroll()
})

onBeforeUnmount(() => {
  if (!import.meta.client) return
  window.removeEventListener('scroll', handleScroll)
})

watch(post, () => {
  nextTick(() => setupContentImageHandlers())
})

const canonicalUrl = computed(() => `https://www.pwijaya.com/posts/${route.params.slug}`)

useSeoMeta({
  title: () => post.value?.title ? `${post.value.title} | Prana Wijaya` : 'Post | Prana Wijaya',
  description: () => post.value?.description || 'Software engineering and technology notes from Prana Wijaya.',
  ogTitle: () => post.value?.title,
  ogDescription: () => post.value?.description,
  ogType: 'article',
  ogUrl: () => canonicalUrl.value,
  ogImage: () => post.value?.thumbnail?.[0]?.url || 'https://www.pwijaya.com/logo.png',
  twitterCard: 'summary_large_image',
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: post.value ? [{
    type: 'application/ld+json',
    children: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.value.title,
      description: post.value.description,
      datePublished: post.value.created_at,
      dateModified: post.value.updated_at,
      mainEntityOfPage: canonicalUrl.value,
      author: { '@type': 'Person', name: 'Prana Apsara Wijaya', url: 'https://www.linkedin.com/in/prana-wijaya/' },
      image: post.value.thumbnail?.[0]?.url,
    }),
  }] : [],
}))

const handleImageError = (event: Event) => {
  const img = event.target as HTMLImageElement
  img.src = '/logo.png'
}
</script>

<template>
  <div class="relative ds-prose-container py-8 sm:py-12 pb-28 sm:pb-16">
    <!-- Flat reading progress bar -->
    <div
      class="fixed top-0 left-0 right-0 h-0.5 z-50 pointer-events-none origin-left bg-accent"
      :style="{ transform: `scaleX(${readProgress})` }"
      aria-hidden="true"
    />

    <!-- Loading skeleton -->
    <div v-if="pending" class="space-y-4 py-6">
      <div class="h-5 w-28 rounded bg-surface-sunken" />
      <div class="aspect-[16/9] rounded-xl bg-surface-sunken" />
      <div class="h-8 w-11/12 rounded bg-surface-sunken" />
      <div class="h-4 w-48 rounded bg-surface-sunken" />
      <div class="space-y-2 pt-4">
        <div class="h-4 w-full rounded bg-surface-sunken" />
        <div class="h-4 w-5/6 rounded bg-surface-sunken" />
        <div class="h-4 w-4/5 rounded bg-surface-sunken" />
      </div>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="ds-card p-10 sm:p-12 text-center my-10">
      <p class="type-meta text-danger mb-2">404</p>
      <h1 class="type-h1 mb-3">Post not found</h1>
      <p class="type-body mb-8 max-w-md mx-auto">
        The post you’re looking for doesn’t exist or has been removed.
      </p>
      <NuxtLink to="/posts" class="ds-btn-primary">
        Back to posts
      </NuxtLink>
    </div>

    <!-- Article -->
    <article v-else-if="post" class="ds-reveal">
      <header class="mb-8">
        <div class="flex items-center justify-between gap-3 mb-6">
          <a
            href="/posts"
            class="ds-btn-ghost px-0 hover:px-3"
            @click.prevent="goBack"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            <span>Back to posts</span>
          </a>

          <button
            type="button"
            :aria-label="copied ? 'Link copied' : 'Copy article link'"
            :class="[
              'hidden sm:inline-flex h-9 rounded-lg items-center gap-1.5 text-xs font-mono border px-3 transition-colors duration-150 ease-out cursor-pointer',
              copied
                ? 'border-line-strong bg-surface-sunken text-success'
                : 'border-line bg-surface text-ink-secondary hover:text-ink hover:border-line-strong',
            ]"
            @click="copyShareLink"
          >
            <svg v-if="!copied" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
            <svg v-else class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span>{{ copied ? 'Copied' : 'Share' }}</span>
          </button>
        </div>

        <div v-if="post.thumbnail?.[0]?.url" class="mb-6 rounded-xl overflow-hidden border border-line bg-surface-sunken">
          <img
            :src="post.thumbnail[0].url"
            :alt="post.title"
            class="w-full h-56 sm:h-72 md:h-80 object-cover"
            @error="handleImageError"
          />
        </div>

        <div class="flex flex-wrap items-center gap-x-2 gap-y-1 type-meta mb-3">
          <time :datetime="post.created_at">{{ formatShortDate(post.created_at) }}</time>
          <span v-if="post.updated_at && post.updated_at !== post.created_at">
            · Updated {{ formatShortDate(post.updated_at) }}
          </span>
        </div>

        <h1 class="type-h1 mb-4">
          {{ post.title }}
        </h1>

        <div v-if="post.tags?.length" class="flex flex-wrap gap-1.5">
          <NuxtLink
            v-for="tag in post.tags"
            :key="tag"
            to="/posts"
            class="ds-chip hover:border-line-strong hover:text-ink"
          >
            {{ tag }}
          </NuxtLink>
        </div>
      </header>

      <div
        class="prose prose-base sm:prose-lg dark:prose-invert max-w-none prose-a:text-accent"
        v-html="post.content"
      />

      <footer class="mt-12 pt-8 border-t border-line flex flex-wrap items-center justify-between gap-4">
        <a
          href="/posts"
          class="ds-btn-secondary"
          @click.prevent="goBack"
        >
          All posts
        </a>
        <button type="button" class="ds-btn-ghost" @click="scrollToTop">
          Back to top
        </button>
      </footer>
    </article>

    <!-- Mobile thumb-zone action bar -->
    <div v-if="post" class="sm:hidden fixed bottom-[calc(88px+env(safe-area-inset-bottom))] left-4 right-4 z-30 pointer-events-none">
      <div class="pointer-events-auto mx-auto max-w-md flex items-center justify-between gap-2 p-1 rounded-xl border border-line-strong bg-surface/95 backdrop-blur-sm shadow-dock dark:shadow-none">
        <a href="/posts" class="ds-btn-secondary h-11 min-h-[44px] px-4 text-xs" @click.prevent="goBack">
          Back
        </a>
        <button
          type="button"
          :class="[
            'flex-1 h-11 min-h-[44px] rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors duration-150 ease-out cursor-pointer',
            copied
              ? 'bg-surface-sunken text-success border border-line-strong'
              : 'bg-ink text-canvas',
          ]"
          @click="copyShareLink"
        >
          {{ copied ? 'Link copied' : 'Share article' }}
        </button>
        <button
          type="button"
          aria-label="Scroll to top"
          class="ds-btn-secondary h-11 min-h-[44px] w-11 px-0 shrink-0"
          @click="scrollToTop"
        >
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>

<style>
.prose img {
  border-radius: 0.75rem;
  max-width: 100%;
  height: auto;
  background-color: rgb(var(--color-surface-sunken));
}
.prose picture {
  display: block;
  max-width: 100%;
}
.prose img.image-fallback { object-fit: contain; padding: 2rem; }
.prose { min-width: 0; overflow-wrap: anywhere; }
.prose h1,
.prose h2,
.prose h3 { overflow-wrap: anywhere; word-break: break-word; font-weight: 500; }
.prose pre { max-width: 100%; overflow-x: auto; border-radius: 0.75rem; }
.prose pre code { display: block; width: max-content; min-width: 100%; }
.prose blockquote { border-left-color: rgb(var(--color-accent)); }

.prose .highlight,
.prose div.highlight {
  background: #19191b;
  border: 1px solid #28282a;
  border-radius: 0.75rem;
  overflow: hidden;
  margin: 1.25rem 0;
}

.prose .highlight pre,
.prose pre.highlight {
  background: #19191b !important;
  color: #ededed;
  margin: 0;
  padding: 1.25rem 1.5rem;
  overflow-x: auto;
  font-size: 0.875rem;
  line-height: 1.7;
  border-radius: 0;
}

.prose .highlight code {
  background: transparent;
  color: inherit;
  padding: 0;
  font-size: inherit;
}

.prose .highlight__panel { display: none; }

.prose .highlight .k,
.prose .highlight .kd,
.prose .highlight .kn,
.prose .highlight .kr,
.prose .highlight .kt { color: #93c5fd; }
.prose .highlight .nf,
.prose .highlight .fm { color: #60a5fa; }
.prose .highlight .s,
.prose .highlight .s1,
.prose .highlight .s2,
.prose .highlight .sb,
.prose .highlight .sc,
.prose .highlight .sd,
.prose .highlight .se,
.prose .highlight .si,
.prose .highlight .sx { color: #86efac; }
.prose .highlight .mi,
.prose .highlight .mf,
.prose .highlight .mh,
.prose .highlight .mo,
.prose .highlight .il { color: #fcd34d; }
.prose .highlight .c,
.prose .highlight .c1,
.prose .highlight .cm,
.prose .highlight .cs,
.prose .highlight .cp { color: #85858b; }
.prose .highlight .o,
.prose .highlight .ow { color: #a1a1a6; }
.prose .highlight .n,
.prose .highlight .na,
.prose .highlight .nb,
.prose .highlight .nc,
.prose .highlight .nd,
.prose .highlight .ne,
.prose .highlight .ni,
.prose .highlight .nl,
.prose .highlight .nn,
.prose .highlight .no,
.prose .highlight .nt,
.prose .highlight .nv,
.prose .highlight .nx { color: #ededed; }
.prose .highlight .p,
.prose .highlight .pi,
.prose .highlight .pn { color: #a1a1a6; }
.prose .highlight .gd { color: #e5484d; }
.prose .highlight .gi { color: #4cc38a; }
.prose .highlight .gh { color: #60a5fa; font-weight: 500; }
</style>
