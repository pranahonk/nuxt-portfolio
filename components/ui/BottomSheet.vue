<script setup lang="ts">
import { usePrefersReducedMotion } from '~/composables/useMotion'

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
const isEntered = ref(false)
const dragPx = ref(0)
const isDragging = ref(false)

let startY = 0
let lastY = 0
let lastTime = 0
let velocityY = 0
let closeTimer: number | null = null

function lockScroll(lock: boolean) {
  if (!import.meta.client) return
  document.body.style.overflow = lock ? 'hidden' : ''
}

function openSheet() {
  if (closeTimer) {
    window.clearTimeout(closeTimer)
    closeTimer = null
  }
  isVisible.value = true
  dragPx.value = 0
  lockScroll(true)
  if (reducedMotion.value) {
    isEntered.value = true
    return
  }
  isEntered.value = false
  nextTick(() => {
    requestAnimationFrame(() => {
      isEntered.value = true
    })
  })
}

function closeSheet() {
  if (!isVisible.value) return
  isDragging.value = false
  isEntered.value = false
  if (reducedMotion.value) {
    finishClose()
    return
  }
  closeTimer = window.setTimeout(finishClose, 260)
}

function finishClose() {
  isVisible.value = false
  isEntered.value = false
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
  dragPx.value = delta < 0 ? delta * 0.2 : delta
}

function onPointerUp() {
  if (!isDragging.value) return
  isDragging.value = false
  const shouldDismiss = dragPx.value > 110 || velocityY > 0.55
  if (shouldDismiss) {
    closeSheet()
  } else {
    dragPx.value = 0
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (isVisible.value && event.key === 'Escape') {
    event.preventDefault()
    closeSheet()
  }
}

const sheetStyle = computed(() => {
  if (!isEntered.value) {
    return { transform: `translate3d(0, calc(100% + ${Math.max(0, dragPx.value)}px), 0)` }
  }
  return { transform: `translate3d(0, ${dragPx.value}px, 0)` }
})

const backdropStyle = computed(() => {
  if (!isEntered.value) return { opacity: 0 }
  return { opacity: Math.max(0, Math.min(1, 1 - Math.max(0, dragPx.value) / 480)) }
})

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => {
  if (closeTimer) window.clearTimeout(closeTimer)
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
      <div
        class="sheet-backdrop fixed inset-0 bg-black/50 dark:bg-black/70"
        :style="backdropStyle"
        aria-hidden="true"
        @click="closeSheet()"
      />

      <div
        :class="[
          'relative z-10 w-full max-w-lg max-h-[85vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-line-strong bg-surface shadow-dock dark:shadow-none overflow-hidden pb-[env(safe-area-inset-bottom)]',
          !isDragging ? 'sheet-panel' : '',
        ]"
        :style="sheetStyle"
      >
        <div
          class="shrink-0 touch-none cursor-grab active:cursor-grabbing px-6 pt-3 pb-4 border-b border-line select-none"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
        >
          <div class="mx-auto w-10 h-1 rounded-full bg-line-strong mb-3" aria-hidden="true" />
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h2 v-if="title" class="type-h3 text-ink truncate">{{ title }}</h2>
              <p v-if="subtitle" class="type-meta mt-1 truncate">{{ subtitle }}</p>
            </div>
            <button
              type="button"
              aria-label="Close sheet"
              class="h-8 w-8 rounded-lg inline-flex items-center justify-center bg-surface-sunken text-ink-secondary hover:text-ink transition-colors duration-150 ease-out shrink-0 cursor-pointer"
              @pointerdown.stop
              @click="closeSheet()"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto overscroll-contain p-6">
          <slot :close="() => closeSheet()" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.sheet-backdrop {
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.sheet-panel {
  transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}
@media (prefers-reduced-motion: reduce) {
  .sheet-backdrop,
  .sheet-panel {
    transition: none;
  }
}
</style>
