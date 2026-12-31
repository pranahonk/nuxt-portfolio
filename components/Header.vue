<script setup lang="ts">
import avatarSrc from '~/assets/image/avatar-transparent.png'

const route = useRoute()
const scrollProgress = ref(0)

const navItems = [
  { label: 'Home', to: '/' },
  { label: 'Posts', to: '/posts' },
  { label: 'Projects', to: '/projects' },
  { label: 'About', to: '/about' },
]

function isActive(to: string) {
  if (to === '/') return route.path === '/'
  return route.path === to || route.path.startsWith(`${to}/`)
}

function handleScroll() {
  if (!import.meta.client) return
  const max = document.documentElement.scrollHeight - window.innerHeight
  scrollProgress.value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
}

onMounted(() => {
  window.addEventListener('scroll', handleScroll, { passive: true })
  handleScroll()
})

onBeforeUnmount(() => {
  if (import.meta.client) window.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <header class="sticky top-0 z-40 w-full h-16 border-b border-line bg-canvas/95 backdrop-blur-sm">
    <!-- Flat scroll progress hairline -->
    <div
      class="absolute top-0 left-0 right-0 h-0.5 pointer-events-none origin-left bg-accent"
      :style="{ transform: `scaleX(${scrollProgress})` }"
      aria-hidden="true"
    />

    <div class="ds-container h-full">
      <nav aria-label="Primary navigation" class="flex items-center justify-between h-full">
        <!-- Brand / Logo -->
        <NuxtLink
          to="/"
          class="inline-flex items-center gap-3 rounded-lg pr-2 py-1 transition-opacity duration-150 ease-out hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="Prana Wijaya Home"
        >
          <img
            class="h-8 w-8 rounded-full object-cover border border-line-strong"
            :src="avatarSrc"
            alt=""
            width="32"
            height="32"
          />
          <span class="font-medium text-base tracking-tight text-ink">
            pwijaya<span class="text-ink-muted font-mono font-normal text-sm">.com</span>
          </span>
        </NuxtLink>

        <!-- Right Controls -->
        <div class="flex items-center gap-2 sm:gap-4">
          <div class="hidden sm:flex items-center gap-1">
            <NuxtLink
              v-for="item in navItems"
              :key="item.to"
              :to="item.to"
              :aria-current="isActive(item.to) ? 'page' : undefined"
              :class="[
                'px-3 h-9 inline-flex items-center rounded-lg text-sm transition-colors duration-150 ease-out',
                isActive(item.to)
                  ? 'bg-surface-sunken text-ink font-medium border border-line'
                  : 'text-ink-secondary hover:text-ink hover:bg-surface-sunken/70 border border-transparent',
              ]"
            >
              {{ item.label }}
            </NuxtLink>
          </div>

          <ColorSwitcher />
        </div>
      </nav>
    </div>
  </header>
</template>
