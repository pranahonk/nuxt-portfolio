<script setup lang="ts">
const colorMode = useColorMode()
const route = useRoute()

const menuOpen = ref(false)
const sheetOpen = ref(false)
const showTopBtn = ref(false)

// Detail pages render their own mobile bottom thumb-zone action bar
const hasDetailBottomBar = computed(() =>
  /^\/(posts|projects)\/[^/]+/.test(route.path)
)

function handleScroll() {
  if (!import.meta.client) return
  showTopBtn.value = window.scrollY > 360
}

function scrollToTop() {
  menuOpen.value = false
  if (!import.meta.client) return
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function toggleTheme() {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
  menuOpen.value = false
}

function openQuickSheet(closeFab = true) {
  if (closeFab) menuOpen.value = false
  sheetOpen.value = true
}

function goSearchPosts() {
  menuOpen.value = false
  navigateTo('/posts')
}

watch(() => route.fullPath, () => {
  menuOpen.value = false
})

onMounted(() => window.addEventListener('scroll', handleScroll, { passive: true }))
onBeforeUnmount(() => {
  if (import.meta.client) window.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <div>
    <!-- Backdrop for expanded FAB speed dial -->
    <Transition name="fab-scrim">
      <div
        v-if="menuOpen"
        class="fixed inset-0 z-30 bg-slate-950/20 dark:bg-black/35 backdrop-blur-[2px]"
        aria-hidden="true"
        @click="menuOpen = false"
      />
    </Transition>

    <!-- Speed-Dial Floating Action Button (Right Thumb Zone; hidden on mobile detail pages that have their own action bar) -->
    <div
      :class="[
        'fixed bottom-[94px] right-4 sm:bottom-6 sm:right-6 z-40 flex-col items-end gap-2.5',
        hasDetailBottomBar ? 'hidden sm:flex' : 'flex',
      ]"
    >
      <TransitionGroup name="fab-item">
        <button
          v-if="menuOpen"
          key="sheet"
          type="button"
          class="inline-flex items-center gap-2.5 h-11 pl-3.5 pr-4 rounded-full border border-line-strong bg-surface/95 backdrop-blur-xl text-xs font-mono font-medium text-ink shadow-dock hover:border-accent active:scale-95 transition-all cursor-pointer"
          @click="openQuickSheet()"
        >
          <span>Quick menu</span>
          <svg class="w-4 h-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
          </svg>
        </button>

        <button
          v-if="menuOpen"
          key="posts"
          type="button"
          class="inline-flex items-center gap-2.5 h-11 pl-3.5 pr-4 rounded-full border border-line-strong bg-surface/95 backdrop-blur-xl text-xs font-mono font-medium text-ink shadow-dock hover:border-accent active:scale-95 transition-all cursor-pointer"
          @click="goSearchPosts"
        >
          <span>Browse posts</span>
          <svg class="w-4 h-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>

        <button
          v-if="menuOpen && showTopBtn"
          key="top"
          type="button"
          class="inline-flex items-center gap-2.5 h-11 pl-3.5 pr-4 rounded-full border border-line-strong bg-surface/95 backdrop-blur-xl text-xs font-mono font-medium text-ink shadow-dock hover:border-accent active:scale-95 transition-all cursor-pointer"
          @click="scrollToTop"
        >
          <span>Back to top</span>
          <svg class="w-4 h-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </TransitionGroup>

      <!-- Main Morphing FAB (+ <-> x) -->
      <button
        type="button"
        :aria-expanded="menuOpen"
        aria-label="Quick actions"
        :class="[
          'fab-main h-13 w-13 sm:h-14 sm:w-14 rounded-full inline-flex items-center justify-center shadow-dock transition-all duration-300 cursor-pointer active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
          menuOpen
            ? 'bg-ink text-canvas rotate-45'
            : 'bg-accent text-white dark:text-slate-950 hover:bg-accent-hover',
        ]"
        @click="menuOpen = !menuOpen"
      >
        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>
    </div>

    <!-- Bottom Sheet Quick Navigation & Preferences -->
    <UiBottomSheet
      v-model="sheetOpen"
      title="Quick Navigate"
      subtitle="Swipe down or press Esc to dismiss"
    >
      <template #default="{ close }">
        <div class="grid grid-cols-2 gap-2.5 mb-5">
          <NuxtLink
            v-for="link in [
              { label: 'Home', to: '/', sub: 'Overview' },
              { label: 'Dispatches', to: '/posts', sub: 'Writing & news' },
              { label: 'Projects', to: '/projects', sub: 'Case studies' },
              { label: 'About', to: '/about', sub: 'Bio & toolkit' },
            ]"
            :key="link.to"
            :to="link.to"
            class="ds-card p-3.5 hover:border-accent/50 active:scale-[0.97] transition-all"
            @click="close"
          >
            <p class="text-sm font-semibold text-ink">{{ link.label }}</p>
            <p class="type-meta mt-0.5">{{ link.sub }}</p>
          </NuxtLink>
        </div>

        <div class="space-y-2 border-t border-line pt-4">
          <div class="flex items-center justify-between px-1 pb-1">
            <span class="type-meta">Connect</span>
            <Social />
          </div>

          <button
            type="button"
            class="w-full h-12 px-4 rounded-xl border border-line bg-surface-sunken/70 hover:bg-surface-sunken flex items-center justify-between text-sm font-medium text-ink transition-colors cursor-pointer active:scale-[0.98]"
            @click="toggleTheme(); close()"
          >
            <span>Switch color theme</span>
            <span class="type-meta text-accent">Light / Dark</span>
          </button>

          <a
            href="mailto:pranajobs@hotmail.com"
            class="w-full h-12 px-4 rounded-xl border border-line bg-surface-sunken/70 hover:bg-surface-sunken flex items-center justify-between text-sm font-medium text-ink transition-colors active:scale-[0.98]"
            @click="close"
          >
            <span>Email Prana</span>
            <span class="type-meta">↗</span>
          </a>

          <NuxtLink
            to="/privacy-policy"
            class="w-full h-11 px-4 rounded-xl flex items-center justify-between text-xs font-mono text-ink-muted hover:text-ink hover:bg-surface-sunken/60 transition-colors"
            @click="close"
          >
            <span>Privacy Policy</span>
            <span>→</span>
          </NuxtLink>
        </div>
      </template>
    </UiBottomSheet>
  </div>
</template>

<style scoped>
.fab-main {
  height: 3.25rem;
  width: 3.25rem;
  transition-timing-function: cubic-bezier(0.34, 1.45, 0.64, 1);
}
@media (min-width: 640px) {
  .fab-main {
    height: 3.5rem;
    width: 3.5rem;
  }
}

.fab-scrim-enter-active,
.fab-scrim-leave-active {
  transition: opacity 180ms ease;
}
.fab-scrim-enter-from,
.fab-scrim-leave-to {
  opacity: 0;
}

.fab-item-enter-active {
  transition: opacity 200ms ease, transform 280ms cubic-bezier(0.34, 1.45, 0.64, 1);
}
.fab-item-leave-active {
  transition: opacity 130ms ease, transform 150ms cubic-bezier(0.4, 0, 1, 1);
}
.fab-item-enter-from,
.fab-item-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.86);
}

@media (prefers-reduced-motion: reduce) {
  .fab-main,
  .fab-scrim-enter-active,
  .fab-scrim-leave-active,
  .fab-item-enter-active,
  .fab-item-leave-active {
    transition: none;
  }
}
</style>
