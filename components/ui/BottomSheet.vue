<script setup lang="ts">
import { animateSpring, usePrefersReducedMotion } from '~/composables/useMotion'

const props = withDefaults(defineProps<{
  modelValue: boolean
  title?: string
  subtitle?: string
}>(), {
  title: '',
  subtitle: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'close'): void
}>()

const reducedMotion = usePrefersReducedMotion()
const isVisible = ref(false)
const translateY = ref(100) // percentage 0 (open) -> 100 (hidden)
const dragPx = ref(0)
const isDragging = ref(false)

let cancelSpring: (() => void) | null = null
let startY = 0
let lastY = 0
let lastTime = 0
let velocityY = 0

function lockScroll(lock: boolean) {
  if (!import.meta.client) return
  if (lock) {
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = ''
  }
}

function openSheet() {
  isVisible.value = true
  dragPx.value = 0
  lockScroll(true)
  cancelSpring?.()
  if (reducedMotion.value) {
    translateY.value = 0
    return
  }
  translateY.value = 100
  nextTick(() => {
    cancelSpring = animateSpring({
      from: 100,
      to: 0,
      stiffness: 300,
      damping: 29,
      mass: 0.9,
      precision: 0.2,
      onUpdate: (v) => { translateY.value = v },
    })
  })
}

function closeSheet(fromPx = dragPx.value) {
  if (!isVisible.value) return
  cancelSpring?.()
  if (reducedMotion.value) {
    finishClose()
    return
  }
  const sheetHeight = import.meta.client ? Math.min(window.innerHeight * 0.85, 620) : 480
  const startPct = Math.min(100, (fromPx / Math.max(sheetHeight, 1)) * 100 + translateY.value)
  cancelSpring = animateSpring({
    from: startPct,
    to: 105,
    stiffness: 380,
    damping: 36,
    mass: 0.85,
    precision: 0.5,
    onUpdate: (v) => {
      translateY.value = v
      dragPx.value = 0
    },
    onComplete: () => finishClose(),
  })
}

function finishClose() {
  isVisible.value = false
  translateY.value = 100
  dragPx.value = 0
  isDragging.value = false
  lockScroll(false)
  emit('update:modelValue', false)
  emit('close')
}

watch(() => props.modelValue, (open) => {
  if (open) openSheet()
  else if (isVisible.value) closeSheet()
})

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 && event.pointerType === 'mouse') return
  cancelSpring?.()
  isDragging.value = true
  startY = event.clientY
  lastY = event.clientY
  lastTime = performance.now()
  velocityY = 0
  ;(event.currentTarget as HTMLElement)?.setPointerCapture?.(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (!isDragging.value) return
  const delta = event.clientY - startY
  const now = performance.now()
  const dt = Math.max(now - lastTime, 1)
  velocityY = (event.clientY - lastY) / dt
  lastY = event.clientY
  lastTime = now
  // Rubber-band resistance when dragging upward past 0
  dragPx.value = delta < 0 ? delta * 0.22 : delta
}

function onPointerUp() {
  if (!isDragging.value) return
  isDragging.value = false
  const shouldDismiss = dragPx.value > 110 || velocityY > 0.55
  if (shouldDismiss) {
    closeSheet(dragPx.value)
  } else {
    const from = dragPx.value
    cancelSpring?.()
    if (reducedMotion.value) {
      dragPx.value = 0
      return
    }
    cancelSpring = animateSpring({
      from,
      to: 0,
      stiffness: 360,
      damping: 30,
      precision: 0.4,
      onUpdate: (v) => { dragPx.value = v },
    })
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (isVisible.value && event.key === 'Escape') {
    event.preventDefault()
    closeSheet()
  }
}

const sheetStyle = computed(() => ({
  transform: `translate3d(0, calc(${translateY.value}% + ${dragPx.value}px), 0)`,
}))

const backdropOpacity = computed(() => {
  const pct = Math.max(0, Math.min(1, 1 - translateY.value / 100 - Math.max(0, dragPx.value) / 520))
  return pct
})

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => {
  cancelSpring?.()
  lockScroll(false)
  if (import.meta.client) window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isVisible"
      class="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      :aria-label="title || 'Quick sheet'"
    >
      <!-- Backdrop -->
      <div
        class="fixed inset-0 bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm"
        :style="{ opacity: backdropOpacity }"
        aria-hidden="true"
        @click="closeSheet()"
      />

      <!-- Sheet Surface -->
      <div
        class="relative z-10 w-full max-w-lg max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-line-strong/80 bg-surface shadow-2xl shadow-black/40 overflow-hidden will-change-transform pb-[env(safe-area-inset-bottom)]"
        :style="sheetStyle"
      >
        <!-- Drag / Swipe-to-dismiss handle bar -->
        <div
          class="shrink-0 touch-none cursor-grab active:cursor-grabbing px-5 pt-3 pb-3 border-b border-line/70 select-none"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
        >
          <div class="mx-auto w-10 h-1.5 rounded-full bg-line-strong mb-3" aria-hidden="true" />
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h2 v-if="title" class="type-h3 text-ink truncate">{{ title }}</h2>
              <p v-if="subtitle" class="type-meta mt-0.5 truncate">{{ subtitle }}</p>
            </div>
            <button
              type="button"
              aria-label="Close sheet"
              class="h-8 w-8 rounded-lg inline-flex items-center justify-center bg-surface-sunken text-ink-secondary hover:text-ink transition-colors shrink-0 cursor-pointer"
              @pointerdown.stop
              @click="closeSheet()"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Body Slot -->
        <div class="flex-1 overflow-y-auto overscroll-contain p-5">
          <slot :close="() => closeSheet()" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
