<script setup lang="ts">
import { animateSpring, usePrefersReducedMotion } from '~/composables/useMotion'

const reducedMotion = usePrefersReducedMotion()
const pullPx = ref(0)
const isRefreshing = ref(false)
const showDone = ref(false)
const THRESHOLD = 74

let startY = 0
let tracking = false
let cancelSpring: (() => void) | null = null

const progress = computed(() => Math.min(1, pullPx.value / THRESHOLD))
const ringCircumference = 2 * Math.PI * 10
const dashOffset = computed(() => ringCircumference * (1 - progress.value))

function onTouchStart(event: TouchEvent) {
  if (isRefreshing.value || window.scrollY > 2) return
  if (document.querySelector('[role="dialog"]')) return
  startY = event.touches[0].clientY
  tracking = true
  cancelSpring?.()
}

function onTouchMove(event: TouchEvent) {
  if (!tracking || isRefreshing.value) return
  const delta = event.touches[0].clientY - startY
  if (delta <= 0 || window.scrollY > 2) {
    pullPx.value = 0
    return
  }
  // Smooth logarithmic rubber-band damping
  pullPx.value = Math.min(120, Math.pow(delta, 0.84) * 1.45)
}

async function onTouchEnd() {
  if (!tracking) return
  tracking = false
  if (pullPx.value >= THRESHOLD && !reducedMotion.value) {
    isRefreshing.value = true
    snapTo(62)
    try {
      await refreshNuxtData()
      await new Promise(resolve => setTimeout(resolve, 420))
    } catch { /* ignore */ }
    isRefreshing.value = false
    showDone.value = true
    window.setTimeout(() => {
      showDone.value = false
      snapTo(0)
    }, 360)
  } else {
    snapTo(0)
  }
}

function snapTo(target: number) {
  cancelSpring?.()
  if (reducedMotion.value) {
    pullPx.value = target
    return
  }
  cancelSpring = animateSpring({
    from: pullPx.value,
    to: target,
    stiffness: 340,
    damping: 30,
    precision: 0.3,
    onUpdate: (v) => { pullPx.value = Math.max(0, v) },
  })
}

onMounted(() => {
  window.addEventListener('touchstart', onTouchStart, { passive: true })
  window.addEventListener('touchmove', onTouchMove, { passive: true })
  window.addEventListener('touchend', onTouchEnd, { passive: true })
  window.addEventListener('touchcancel', onTouchEnd, { passive: true })
})

onBeforeUnmount(() => {
  cancelSpring?.()
  if (!import.meta.client) return
  window.removeEventListener('touchstart', onTouchStart)
  window.removeEventListener('touchmove', onTouchMove)
  window.removeEventListener('touchend', onTouchEnd)
  window.removeEventListener('touchcancel', onTouchEnd)
})
</script>

<template>
  <div class="relative">
    <!-- Pull-to-refresh spring indicator -->
    <div
      v-if="pullPx > 4 || isRefreshing || showDone"
      aria-live="polite"
      class="pointer-events-none fixed top-[68px] left-1/2 z-50 flex items-center justify-center h-11 w-11 rounded-full border border-line-strong/80 bg-surface/95 backdrop-blur-xl shadow-dock will-change-transform"
      :style="{
        transform: `translate3d(-50%, ${Math.max(0, pullPx - 36)}px, 0) scale(${Math.min(1, 0.65 + progress * 0.35)})`,
        opacity: Math.min(1, progress * 1.4),
      }"
    >
      <svg
        v-if="!showDone"
        class="w-5 h-5"
        :class="isRefreshing ? 'animate-spin text-accent' : 'text-accent'"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          stroke-opacity="0.2"
          stroke-width="2.5"
        />
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          :stroke-dasharray="ringCircumference"
          :stroke-dashoffset="isRefreshing ? ringCircumference * 0.68 : dashOffset"
          transform="rotate(-90 12 12)"
        />
      </svg>
      <svg v-else class="w-5 h-5 text-success" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    </div>

    <slot />
  </div>
</template>
