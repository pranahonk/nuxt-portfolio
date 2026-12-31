<script setup lang="ts">
const route = useRoute()

const items = [
  { label: 'Home', to: '/', key: 'home' },
  { label: 'Posts', to: '/posts', key: 'posts' },
  { label: 'Projects', to: '/projects', key: 'projects' },
  { label: 'About', to: '/about', key: 'about' },
] as const

const activeIndex = computed(() => {
  return items.findIndex((item) => {
    if (item.to === '/') return route.path === '/'
    return route.path === item.to || route.path.startsWith(`${item.to}/`)
  })
})
</script>

<template>
  <nav
    aria-label="Mobile bottom navigation"
    class="sm:hidden fixed bottom-0 left-0 right-0 z-40 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none"
  >
    <div class="pointer-events-auto relative mx-auto max-w-md grid grid-cols-4 p-1 rounded-xl border border-line-strong bg-surface/95 backdrop-blur-sm shadow-dock dark:shadow-none">
      <!-- Sliding active indicator -->
      <span
        v-if="activeIndex >= 0"
        class="tab-pill pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/4)] rounded-lg bg-surface-sunken border border-line"
        :style="{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }"
        aria-hidden="true"
      />

      <NuxtLink
        v-for="(item, idx) in items"
        :key="item.to"
        :to="item.to"
        :aria-current="activeIndex === idx ? 'page' : undefined"
        :class="[
          'relative z-10 flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-lg text-xs select-none transition-colors duration-150 ease-out active:scale-[0.98]',
          activeIndex === idx ? 'text-accent font-medium' : 'text-ink-muted hover:text-ink',
        ]"
      >
        <svg v-if="item.key === 'home'" class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z" />
        </svg>
        <svg v-else-if="item.key === 'posts'" class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h10" />
        </svg>
        <svg v-else-if="item.key === 'projects'" class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
        <svg v-else class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
        </svg>
        <span class="leading-none">{{ item.label }}</span>
      </NuxtLink>
    </div>
  </nav>
</template>

<style scoped>
.tab-pill {
  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}
@media (prefers-reduced-motion: reduce) {
  .tab-pill {
    transition: none;
  }
}
</style>
