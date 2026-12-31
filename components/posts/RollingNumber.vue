<script setup lang="ts">
const props = withDefaults(defineProps<{
  value: number
  prefix?: string
  suffix?: string
  rollOnMount?: boolean
}>(), {
  prefix: '',
  suffix: '',
  rollOnMount: false,
})

const reducedMotion = usePrefersReducedMotion()
const displayValue = ref<number>(Number.isFinite(props.value) ? Math.max(0, Math.round(props.value)) : 0)
let rafId: number | null = null

function tweenTo(target: number) {
  const safeTarget = Number.isFinite(target) ? Math.max(0, Math.round(target)) : 0
  if (rafId !== null && import.meta.client) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
  if (!import.meta.client || reducedMotion.value || displayValue.value === safeTarget) {
    displayValue.value = safeTarget
    return
  }
  const from = displayValue.value
  const start = performance.now()
  const duration = 320
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / duration)
    const eased = 1 - Math.pow(1 - t, 3)
    displayValue.value = Math.round(from + (safeTarget - from) * eased)
    if (t < 1) {
      rafId = window.requestAnimationFrame(tick)
    } else {
      displayValue.value = safeTarget
      rafId = null
    }
  }
  rafId = window.requestAnimationFrame(tick)
}

watch(() => props.value, (next) => {
  tweenTo(next)
})

onBeforeUnmount(() => {
  if (rafId !== null && import.meta.client) {
    window.cancelAnimationFrame(rafId)
  }
})
</script>

<template>
  <span class="tabular-nums">{{ prefix }}{{ displayValue }}{{ suffix }}</span>
</template>
