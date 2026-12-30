<script setup lang="ts">
import type { PostSummary } from '~/utils/post-format'
import { useHomepageMotion } from '~/composables/useHomepageMotion'

const homeRootEl = ref<HTMLElement | null>(null)
useHomepageMotion(homeRootEl)

const { data, pending } = useLazyFetch<{ posts: PostSummary[]; total: number | null; hasMore: boolean }>(
  '/api/posts?page=1&limit=6',
  { transform: (res) => res?.posts?.slice(0, 3) || [] }
)
</script>

<template>
  <div ref="homeRootEl" class="relative overflow-x-clip">
    <!-- Subtle ambient top wash -->
    <div
      class="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] max-w-[140vw] h-[380px] rounded-full bg-gradient-to-b from-indigo-500/10 via-violet-500/5 to-transparent dark:from-indigo-500/15 dark:via-violet-500/5 blur-3xl -z-0"
      aria-hidden="true"
    />

    <div class="relative z-10 ds-container">
      <Hero />
      <TechStack />
      <Blogs :posts="data || []" :loading="pending" title="Latest dispatches" />
      <Projects />
    </div>
  </div>
</template>
