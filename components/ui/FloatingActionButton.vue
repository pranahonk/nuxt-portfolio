<script setup lang="ts">
const colorMode = useColorMode()
const route = useRoute()

const menuOpen = ref(false)
const sheetOpen = ref(false)
const showTopBtn = ref(false)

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

function openQuickSheet() {
  menuOpen.value = false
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
    <Transition name="fab-scrim">
      <div
        v-if="menuOpen"
        class="fixed inset-0 z-30 bg-black/25 dark:bg-black/50"
        aria-hidden="true"
        @click="menuOpen = false"
      />
    </Transition>

    <div
      :class="[
        'fixed bottom-24 right-4 sm:bottom-6 sm:right-6 z-40 flex-col items-end gap-2',
        hasDetailBottomBar ? 'hidden sm:flex' : 'flex',
      ]"
    >
      <TransitionGroup name="fab-item">
        <button
          v-if="menuOpen"
          key="sheet"
          type="button"
          class="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-line-strong bg-surface text-xs font-medium text-ink shadow-dock dark:shadow-none hover:bg-surface-sunken active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ease-out cursor-pointer"
          @click="openQuickSheet()"
        >
          <span>Quick menu</span>
          <svg class="w-4 h-4 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
          class="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-line-strong bg-surface text-xs font-medium text-ink shadow-dock dark:shadow-none hover:bg-surface-sunken active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ease-out cursor-pointer"
          @click="goSearchPosts"
        >
          <span>Browse posts</span>
          <svg class="w-4 h-4 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>

        <button
          v-if="menuOpen && showTopBtn"
          key="top"
          type="button"
          class="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-line-strong bg-surface text-xs font-medium text-ink shadow-dock dark:shadow-none hover:bg-surface-sunken active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ease-out cursor-pointer"
          @click="scrollToTop"
        >
          <span>Back to top</span>
          <svg class="w-4 h-4 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </TransitionGroup>

      <button
        type="button"
        :aria-expanded="menuOpen"
        aria-label="Quick actions"
        :class="[
          'fab-main h-11 w-11 rounded-lg border inline-flex items-center justify-center shadow-card dark:shadow-none cursor-pointer active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
          menuOpen
            ? 'bg-ink text-canvas border-ink rotate-45'
            : 'bg-surface text-ink border-line-strong hover:bg-surface-sunken',
        ]"
        @click="menuOpen = !menuOpen"
      >
        <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>
    </div>

    <UiBottomSheet
      v-model="sheetOpen"
      title="Quick navigate"
      subtitle="Swipe down or press Esc to close"
    >
      <template #default="{ close }">
        <div class="grid grid-cols-2 gap-3 mb-5">
          <NuxtLink
            v-for="link in [
              { label: 'Home', to: '/', sub: 'Overview' },
              { label: 'Posts', to: '/posts', sub: 'Writing & news' },
              { label: 'Projects', to: '/projects', sub: 'Case studies' },
              { label: 'About', to: '/about', sub: 'Bio & toolkit' },
            ]"
            :key="link.to"
            :to="link.to"
            class="ds-card ds-card-interactive p-4"
            @click="close"
          >
            <p class="text-sm font-medium text-ink">{{ link.label }}</p>
            <p class="type-meta mt-1">{{ link.sub }}</p>
          </NuxtLink>
        </div>

        <div class="space-y-2 border-t border-line pt-4">
          <div class="flex items-center justify-between px-1 pb-1">
            <span class="type-meta">Connect</span>
            <Social />
          </div>

          <button
            type="button"
            class="w-full h-11 px-4 rounded-lg border border-line bg-surface-sunken hover:border-line-strong flex items-center justify-between text-sm font-medium text-ink transition-colors duration-150 ease-out cursor-pointer"
            @click="toggleTheme(); close()"
          >
            <span>Switch color theme</span>
            <span class="type-meta">Light / Dark</span>
          </button>

          <a
            href="mailto:pranajobs@hotmail.com"
            class="w-full h-11 px-4 rounded-lg border border-line bg-surface-sunken hover:border-line-strong flex items-center justify-between text-sm font-medium text-ink transition-colors duration-150 ease-out"
            @click="close"
          >
            <span>Email Prana</span>
            <svg class="w-4 h-4 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M7 17L17 7M7 7h10v10" />
            </svg>
          </a>

          <NuxtLink
            to="/privacy-policy"
            class="w-full h-10 px-4 rounded-lg flex items-center justify-between text-xs font-mono text-ink-muted hover:text-ink hover:bg-surface-sunken transition-colors duration-150 ease-out"
            @click="close"
          >
            <span>Privacy policy</span>
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </NuxtLink>
        </div>
      </template>
    </UiBottomSheet>
  </div>
</template>

<style scoped>
.fab-main {
  transition:
    transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
    background-color 150ms cubic-bezier(0.22, 1, 0.36, 1),
    border-color 150ms cubic-bezier(0.22, 1, 0.36, 1),
    color 150ms cubic-bezier(0.22, 1, 0.36, 1);
}

.fab-scrim-enter-active,
.fab-scrim-leave-active {
  transition: opacity 160ms cubic-bezier(0.22, 1, 0.36, 1);
}
.fab-scrim-enter-from,
.fab-scrim-leave-to {
  opacity: 0;
}

.fab-item-enter-active {
  transition: opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.fab-item-leave-active {
  transition: opacity 120ms cubic-bezier(0.22, 1, 0.36, 1), transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
}
.fab-item-enter-from,
.fab-item-leave-to {
  opacity: 0;
  transform: translateY(6px);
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
