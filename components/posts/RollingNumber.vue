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
const displayValue = ref<number>(props.value)

onMounted(() => {
  if (props.rollOnMount && !reducedMotion.value && props.value > 0) {
    // Brief reset to 0 on next frame for an odometer entrance roll
    displayValue.value = 0
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        displayValue.value = props.value
      }, 60)
    })
  }
})

watch(() => props.value, (next) => {
  displayValue.value = next
})

const chars = computed(() => {
  const safe = Number.isFinite(displayValue.value) ? Math.max(0, Math.round(displayValue.value)) : 0
  return String(safe).split('')
})

const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
</script>

<template>
  <span class="rolling-number inline-flex items-baseline tabular-nums" :aria-label="`${prefix}${value}${suffix}`">
    <span class="sr-only">{{ prefix }}{{ value }}{{ suffix }}</span>
    <span v-if="prefix" class="whitespace-pre" aria-hidden="true">{{ prefix }}</span>
    <span
      v-for="(char, idx) in chars"
      :key="`col-${chars.length - idx}`"
      class="rolling-slot relative inline-flex overflow-hidden h-[1.15em] leading-[1.15em]"
      aria-hidden="true"
    >
      <span
        class="rolling-track flex flex-col will-change-transform"
        :style="{
          transform: `translate3d(0, -${Number(char) * 10}%, 0)`,
          transitionDelay: reducedMotion ? '0ms' : `${Math.min(idx, 4) * 35}ms`,
        }"
      >
        <span
          v-for="d in digits"
          :key="d"
          class="h-[1.15em] leading-[1.15em] text-center block"
        >
          {{ d }}
        </span>
      </span>
    </span>
    <span v-if="suffix" class="whitespace-pre" aria-hidden="true">{{ suffix }}</span>
  </span>
</template>

<style scoped>
.rolling-slot {
  display: inline-block;
  vertical-align: -0.15em;
}

.rolling-track {
  transition: transform 560ms cubic-bezier(0.22, 1.24, 0.36, 1);
}

@media (prefers-reduced-motion: reduce) {
  .rolling-track {
    transition: none;
  }
}
</style>
