<script setup lang="ts">
import { animateSpring, usePrefersReducedMotion } from '~/composables/useMotion'

export interface ProjectItem {
  id: string
  slug?: string
  title: string
  description: string
  fullDescription?: string
  techStack: string[]
  liveUrl?: string
  codeUrl?: string
  openSource?: boolean
  coverImage?: string
  images?: string[]
  features?: string[]
  challenges?: string[]
  learnings?: string[]
  gradient: string
}

const props = defineProps<{
  project: ProjectItem | null
  sourceRect: DOMRect | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'closed'): void
}>()

const reducedMotion = usePrefersReducedMotion()
const isVisible = ref(false)
const isClosing = ref(false)
const contentReady = ref(false)
const progress = ref(0)
const swipeY = ref(0)
const isDragging = ref(false)
const imgFailed = ref(false)

let cancelAnim: (() => void) | null = null
let activeSlug = ''
let sessionToken = 0
let dragStartY = 0
let lastDragY = 0
let lastDragTime = 0
let dragVelocity = 0

const originRect = ref({ left: 40, top: 60, width: 320, height: 260, radius: 12 })

function computeTarget() {
  if (!import.meta.client) return { left: 40, top: 32, width: 880, height: 700, radius: 16 }
  const vw = window.innerWidth
  const vh = window.innerHeight
  if (vw < 640) return { left: 0, top: 16, width: vw, height: vh - 16, radius: 16 }
  const width = Math.min(860, vw - 48)
  const height = Math.min(vh - 48, 860)
  return { left: (vw - width) / 2, top: (vh - height) / 2, width, height, radius: 16 }
}

const targetRect = ref(computeTarget())

const layerStyle = computed(() => {
  const t = Math.max(0, Math.min(1, progress.value))
  const from = originRect.value
  const to = targetRect.value
  const left = from.left + (to.left - from.left) * t
  const top = from.top + (to.top - from.top) * t + swipeY.value
  const width = Math.max(120, from.width + (to.width - from.width) * t)
  const height = Math.max(120, from.height + (to.height - from.height) * t)
  const radius = Math.max(0, from.radius + (to.radius - from.radius) * t)
  return {
    transform: `translate3d(${left}px, ${top}px, 0)`,
    width: `${width}px`,
    height: `${height}px`,
    borderRadius: `${radius}px`,
    opacity: isClosing.value && reducedMotion.value ? 0 : Math.min(1, Math.max(0.25, t * 2 + 0.25)),
  }
})

const backdropOpacity = computed(() => {
  const base = Math.max(0, Math.min(1, progress.value))
  return Math.max(0, base - Math.max(0, swipeY.value) / 480)
})

function findLiveRect(slug: string): DOMRect | null {
  if (!import.meta.client || !slug) return null
  const el = document.querySelector<HTMLElement>(`[data-project-slug="${CSS.escape(slug)}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? r : null
}

function lockScroll(lock: boolean) {
  if (!import.meta.client) return
  document.body.style.overflow = lock ? 'hidden' : ''
}

function openLayer(project: ProjectItem, rect: DOMRect | null) {
  sessionToken += 1
  activeSlug = project.slug || project.id
  imgFailed.value = false
  isClosing.value = false
  isVisible.value = true
  contentReady.value = false
  swipeY.value = 0
  targetRect.value = computeTarget()

  const src = rect ?? findLiveRect(activeSlug)
  originRect.value = src
    ? { left: src.left, top: src.top, width: src.width, height: src.height, radius: 12 }
    : { left: targetRect.value.left + 20, top: targetRect.value.top + 48, width: Math.max(240, targetRect.value.width - 40), height: 260, radius: 16 }

  lockScroll(true)
  cancelAnim?.()
  if (reducedMotion.value) {
    progress.value = 1
    contentReady.value = true
    return
  }
  progress.value = 0
  nextTick(() => {
    cancelAnim = animateSpring({
      from: 0,
      to: 1,
      duration: 280,
      onUpdate: (v) => {
        progress.value = v
        if (v > 0.5 && !contentReady.value) contentReady.value = true
      },
      onComplete: () => { contentReady.value = true },
    })
  })
}

function requestClose() {
  if (!isVisible.value || isClosing.value) return
  const closingToken = sessionToken
  isClosing.value = true
  contentReady.value = false
  const live = findLiveRect(activeSlug)
  if (live) originRect.value = { left: live.left, top: live.top, width: live.width, height: live.height, radius: 12 }
  cancelAnim?.()
  if (reducedMotion.value) {
    finishClose(closingToken)
    return
  }
  swipeY.value = 0
  cancelAnim = animateSpring({
    from: progress.value,
    to: 0,
    duration: 220,
    onUpdate: (v) => {
      if (closingToken !== sessionToken) return
      progress.value = v
    },
    onComplete: () => finishClose(closingToken),
  })
}

function finishClose(token = sessionToken) {
  if (token !== sessionToken) return
  isVisible.value = false
  isClosing.value = false
  progress.value = 0
  swipeY.value = 0
  lockScroll(false)
  activeSlug = ''
  emit('close')
  emit('closed')
}

function onHandleDown(event: PointerEvent) {
  if (event.button !== 0 && event.pointerType === 'mouse') return
  isDragging.value = true
  dragStartY = event.clientY
  lastDragY = event.clientY
  lastDragTime = performance.now()
  dragVelocity = 0
  ;(event.currentTarget as HTMLElement)?.setPointerCapture?.(event.pointerId)
}

function onHandleMove(event: PointerEvent) {
  if (!isDragging.value) return
  const delta = event.clientY - dragStartY
  const now = performance.now()
  dragVelocity = (event.clientY - lastDragY) / Math.max(now - lastDragTime, 1)
  lastDragY = event.clientY
  lastDragTime = now
  swipeY.value = delta < 0 ? delta * 0.2 : delta
}

function onHandleUp() {
  if (!isDragging.value) return
  isDragging.value = false
  if (swipeY.value > 110 || dragVelocity > 0.55) {
    requestClose()
  } else {
    const from = swipeY.value
    cancelAnim?.()
    cancelAnim = animateSpring({
      from,
      to: 0,
      duration: 220,
      precision: 0.4,
      onUpdate: (v) => { swipeY.value = v },
    })
  }
}

watch(() => props.project, (next) => {
  if (next) openLayer(next, props.sourceRect)
  else if (isVisible.value && !isClosing.value) requestClose()
})

function handleKeydown(event: KeyboardEvent) {
  if (isVisible.value && event.key === 'Escape') {
    event.preventDefault()
    requestClose()
  }
}

function handleResize() {
  if (isVisible.value) targetRect.value = computeTarget()
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown, true)
  window.addEventListener('resize', handleResize, { passive: true })
})

onBeforeUnmount(() => {
  cancelAnim?.()
  lockScroll(false)
  if (import.meta.client) {
    window.removeEventListener('keydown', handleKeydown, true)
    window.removeEventListener('resize', handleResize)
  }
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isVisible && project"
      class="fixed inset-0 z-[105]"
      role="dialog"
      aria-modal="true"
      :aria-label="project.title"
    >
      <div
        class="fixed inset-0 bg-black/55 dark:bg-black/75"
        :style="{ opacity: backdropOpacity }"
        aria-hidden="true"
        @click="requestClose"
      />

      <div
        class="fixed top-0 left-0 flex flex-col overflow-hidden border border-line-strong bg-surface shadow-dock dark:shadow-none pb-[env(safe-area-inset-bottom)]"
        :style="layerStyle"
      >
        <div
          class="shrink-0 touch-none cursor-grab active:cursor-grabbing px-4 sm:px-6 pt-3 pb-3 border-b border-line bg-surface select-none"
          @pointerdown="onHandleDown"
          @pointermove="onHandleMove"
          @pointerup="onHandleUp"
          @pointercancel="onHandleUp"
        >
          <div class="sm:hidden mx-auto w-10 h-1 rounded-full bg-line-strong mb-2" aria-hidden="true" />
          <div class="flex items-center justify-between gap-2">
            <span class="type-meta truncate">Project preview</span>
            <div class="flex items-center gap-2 shrink-0" @pointerdown.stop>
              <NuxtLink
                :to="`/projects/${project.slug || project.id}`"
                class="h-8 px-3 rounded-lg border border-line text-xs font-medium text-ink hover:bg-surface-sunken inline-flex items-center gap-1 transition-colors duration-150 ease-out"
                @click="lockScroll(false)"
              >
                <span class="hidden sm:inline">Full case study</span>
                <span class="sm:hidden">Open</span>
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M7 17L17 7" />
                  <path d="M7 7h10v10" />
                </svg>
              </NuxtLink>
              <button
                type="button"
                aria-label="Close project preview"
                class="h-8 w-8 rounded-lg bg-surface-sunken hover:bg-line text-ink inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer"
                @click="requestClose"
              >
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto overscroll-contain">
          <div class="relative aspect-[16/9] sm:aspect-[21/9] overflow-hidden bg-surface-sunken border-b border-line">
            <img
              v-if="project.coverImage && !imgFailed"
              :src="project.coverImage"
              :alt="project.title"
              class="w-full h-full object-cover object-top"
              @error="imgFailed = true"
            />
            <div v-else class="w-full h-full flex items-center justify-center bg-surface-sunken">
              <span class="font-mono text-2xl font-medium text-ink-muted">
                {{ project.title.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() }}
              </span>
            </div>
          </div>

          <div class="max-w-2xl mx-auto px-5 sm:px-8 py-6 sm:py-8">
            <h2
              :class="['stage-el type-h1 mb-3', contentReady ? 'is-ready' : '']"
              style="--d: 0ms"
            >
              {{ project.title }}
            </h2>

            <div
              :class="['stage-el flex flex-wrap gap-2 mb-5', contentReady ? 'is-ready' : '']"
              style="--d: 40ms"
            >
              <span class="ds-chip">
                <PostsRollingNumber :value="project.techStack?.length || 0" suffix=" technologies" />
              </span>
              <span v-if="project.features?.length" class="ds-chip">
                <PostsRollingNumber :value="project.features.length" suffix=" key features" />
              </span>
              <span v-if="project.images?.length" class="ds-chip">
                <PostsRollingNumber :value="project.images.length" suffix=" screenshots" />
              </span>
            </div>

            <p
              :class="['stage-el type-body mb-6', contentReady ? 'is-ready' : '']"
              style="--d: 80ms"
            >
              {{ project.fullDescription || project.description }}
            </p>

            <div
              :class="['stage-el flex flex-wrap gap-1.5 mb-8', contentReady ? 'is-ready' : '']"
              style="--d: 120ms"
            >
              <span v-for="tech in project.techStack" :key="tech" class="ds-chip">
                {{ tech }}
              </span>
            </div>

            <div
              :class="['stage-el flex flex-col sm:flex-row gap-3 pt-5 border-t border-line', contentReady ? 'is-ready' : '']"
              style="--d: 160ms"
            >
              <a
                v-if="project.liveUrl"
                :href="project.liveUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="ds-btn-primary flex-1"
              >
                <span>Live site</span>
                <IconExternalLink class="w-4 h-4" />
              </a>
              <NuxtLink
                :to="`/projects/${project.slug || project.id}`"
                class="ds-btn-secondary flex-1"
                @click="lockScroll(false)"
              >
                Full case study
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.stage-el {
  opacity: 0;
  transform: translateY(8px);
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: var(--d, 0ms);
}
.stage-el.is-ready {
  opacity: 1;
  transform: translateY(0);
}
@media (prefers-reduced-motion: reduce) {
  .stage-el {
    transition: none;
    transform: none;
  }
  .stage-el.is-ready {
    opacity: 1;
  }
}
</style>
