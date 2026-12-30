<script setup lang="ts">
const route = useRoute()
const { $notion } = useNuxtApp()
const { data, pending } = useLazyAsyncData(`notion-${route.params.id}`, () =>
  $notion.getPageBlocks(route.params.id.toString())
)
</script>

<template>
  <div class="ds-container py-8 sm:py-12">
    <div class="mb-6">
      <NuxtLink to="/" class="ds-btn-ghost px-0 hover:px-2.5">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        Back home
      </NuxtLink>
    </div>

    <div v-if="pending" class="ds-prose-container space-y-4 py-8">
      <div class="h-8 w-2/3 rounded-lg bg-surface-sunken animate-pulse" />
      <div class="h-4 w-full rounded bg-surface-sunken animate-pulse" />
      <div class="h-4 w-5/6 rounded bg-surface-sunken animate-pulse" />
      <div class="h-40 w-full rounded-2xl bg-surface-sunken animate-pulse mt-4" />
    </div>

    <div v-else class="ds-card p-4 sm:p-8 overflow-x-clip">
      <NotionRenderer :blockMap="data" fullPage prism katex />
    </div>
  </div>
</template>
