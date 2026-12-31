<script setup lang="ts">
import { usePrefersReducedMotion } from '~/composables/useMotion'

const reducedMotion = usePrefersReducedMotion()
const pullPx = ref(0)
const isRefreshing = ref(false)
const showDone = ref(false)
const THRESHOLD = 72

let startY = 0
let tracking = false

const progress = computed(() => Math.min(1, pullPx.value / THRESHOLD))
const ringCircumference = 2 * Math.PI * 10
const dashOffset = computed(() => ringCircumference * (1 - progress.value))

function onTouchStart(event: TouchEvent) {
  if (isRefreshing.value || window.scrollY > 2) return
  if (document.querySelector('[role="dialog"]')) return
  startY = event.touches[0].clientY
  tracking = true
}

function onTouchMove(event: TouchEvent) {
  if (!tracking || isRefreshing.value) return
  const delta = event.touches[0].clientY - startY
  if (delta <= 0 || window.scrollY > 2) {
    pullPx.value = 0
    return
  }
  pullPx.value = Math.min(112, Math.pow(delta, 0.84) * 1.4)
}

async function onTouchEnd() {
  if (!tracking) return
  tracking = false
  if (pullPx.value >= THRESHOLD && !reducedMotion.value) {
    isRefreshing.value = true
    pullPx.value = 56
    try {
      await refreshNuxtData()
      await new Promise(resolve => setTimeout(resolve, 360))
    } catch { /* ignore */ }
    isRefreshing.value = false
    showDone.value = true
    window.setTimeout(() => {
      showDone.value = false
      pullPx.value = 0
    }, 320)
  } else {
    pullPx.value = 0
  }
}

onMounted(() => {
  window.addEventListener('touchstart', onTouchStart, { passive: true })
  window.addEventListener('touchmove', onTouchMove, { passive: true })
  window.addEventListener('touchend', onTouchEnd, { passive: true })
  window.addEventListener('touchcancel', onTouchEnd, { passive: true })
})

onBeforeUnmount(() => {
  if (!import.meta.client) return
  window.removeEventListener('touchstart', onTouchStart)
  window.removeEventListener('touchmove', onTouchMove)
  window.removeEventListener('touchend', onTouchEnd)
  window.removeEventListener('touchcancel', onTouchEnd)
})
</script>

<template>
  <div class="relative">
    <div
      v-if="pullPx > 4 || isRefreshing || showDone"
      aria-live="polite"
      class="pointer-events-none fixed top-16 left-1/2 z-50 flex items-center justify-center h-10 w-10 rounded-full border border-line-strong bg-surface shadow-dock dark:shadow-none transition-[transform,opacity] duration-150 ease-out"
      :style="{
        transform: `translate3d(-50%, ${Math.max(0, pullPx - 32)}px, 0)`,
        opacity: Math.min(1, progress * 1.4),
      }"
    >
      <svg
        v-if="!showDone"
        class="w-[18px] h-[18px] text-accent"
        :class="isRefreshing ? 'animate-spin' : ''"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-opacity="0.2" stroke-width="2" />
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          :stroke-dasharray="ringCircumference"
          :stroke-dashoffset="isRefreshing ? ringCircumference * 0.68 : dashOffset"
          transform="rotate(-90 12 12)"
        />
      </svg>
      <svg v-else class="w-[18px] h-[18px] text-success" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    </div>

    <slot />
  </div>
</template>
