<script setup lang="ts">
import avatarSrc from '~/assets/image/avatar-transparent.png'

const route = useRoute()
const isScrolled = ref(false)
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
  isScrolled.value = window.scrollY > 18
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
  <header
    :class="[
      'sticky top-0 z-40 w-full transition-all duration-300',
      isScrolled
        ? 'border-b border-line-strong/80 bg-canvas/90 backdrop-blur-2xl shadow-sm'
        : 'border-b border-line/50 bg-canvas/70 backdrop-blur-xl',
    ]"
  >
    <!-- Global Scroll Progress Hairline -->
    <div
      class="absolute top-0 left-0 right-0 h-[2px] pointer-events-none origin-left bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-400"
      :style="{ transform: `scaleX(${scrollProgress})` }"
      aria-hidden="true"
    />

    <div class="ds-container">
      <nav
        aria-label="Primary navigation"
        :class="[
          'flex items-center justify-between transition-all duration-300',
          isScrolled ? 'h-14 sm:h-16' : 'h-16 sm:h-[72px]',
        ]"
      >
        <!-- Brand / Logo -->
        <NuxtLink
          to="/"
          class="group inline-flex items-center gap-3 rounded-full pr-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="Prana Wijaya Home"
        >
          <img
            class="h-9 w-9 sm:h-10 sm:w-10 rounded-full object-cover ring-2 ring-line group-hover:ring-accent/50 transition-all duration-300 group-hover:scale-105"
            :src="avatarSrc"
            alt=""
            width="40"
            height="40"
          />
          <span class="font-semibold text-sm sm:text-[15px] tracking-tight text-ink group-hover:text-accent transition-colors">
            pwijaya<span class="text-ink-muted font-mono font-normal">.com</span>
          </span>
        </NuxtLink>

        <!-- Right Controls -->
        <div class="flex items-center gap-2 sm:gap-3">
          <div class="hidden sm:flex items-center gap-1 p-1 rounded-full border border-line/80 bg-surface/80 shadow-sm">
            <NuxtLink
              v-for="item in navItems"
              :key="item.to"
              :to="item.to"
              :aria-current="isActive(item.to) ? 'page' : undefined"
              :class="[
                'relative px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200 active:scale-[0.96]',
                isActive(item.to)
                  ? 'bg-ink text-canvas shadow-sm'
                  : 'text-ink-secondary hover:text-ink hover:bg-surface-sunken/80',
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
