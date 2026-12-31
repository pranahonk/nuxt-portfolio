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
  <div ref="homeRootEl" class="ds-container">
    <Hero />
    <TechStack />
    <Blogs :posts="data || []" :loading="pending" title="Latest posts" />
    <Projects />
  </div>
</template>
