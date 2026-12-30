<script setup lang="ts">
import type { ProjectItem } from '~/components/projects/ProjectPreviewLayer.vue'
import { usePrefersReducedMotion } from '~/composables/useMotion'

const props = withDefaults(defineProps<{
  project: ProjectItem
  index?: number
  isExpanded?: boolean
}>(), {
  index: 0,
  isExpanded: false,
})

const emit = defineEmits<{
  (e: 'open-preview', payload: { project: ProjectItem; rect: DOMRect | null }): void
}>()

const reducedMotion = usePrefersReducedMotion()
const cardEl = ref<HTMLElement | null>(null)
const isHovered = ref(false)
const imgFailed = ref(false)
const rotX = ref(0)
const rotY = ref(0)
const glareX = ref(50)
const glareY = ref(50)
let rafId: number | null = null
let pendingEvent: PointerEvent | null = null

function updateTilt() {
  rafId = null
  if (!pendingEvent || !cardEl.value || reducedMotion.value) return
  const rect = cardEl.value.getBoundingClientRect()
  const px = (pendingEvent.clientX - rect.left) / Math.max(rect.width, 1)
  const py = (pendingEvent.clientY - rect.top) / Math.max(rect.height, 1)
  rotY.value = (px - 0.5) * 14 // subtle -7deg..+7deg
  rotX.value = (0.5 - py) * 12
  glareX.value = px * 100
  glareY.value = py * 100
}

function handlePointerMove(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || reducedMotion.value) return
  pendingEvent = event
  isHovered.value = true
  if (rafId === null && import.meta.client) {
    rafId = window.requestAnimationFrame(updateTilt)
  }
}

function handlePointerLeave() {
  isHovered.value = false
  rotX.value = 0
  rotY.value = 0
  if (rafId !== null && import.meta.client) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
}

function handleOpen(event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  event.stopPropagation()
  emit('open-preview', { project: props.project, rect: cardEl.value?.getBoundingClientRect() ?? null })
}

function handleCardClick(event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  const target = event.target as HTMLElement | null
  if (target?.closest('a, button')) return
  emit('open-preview', { project: props.project, rect: cardEl.value?.getBoundingClientRect() ?? null })
}

const tiltStyle = computed(() => ({
  '--float-delay': `${-(props.index % 6) * 0.85}s`,
  '--float-dur': `${5.4 + (props.index % 3) * 0.9}s`,
  transform: isHovered.value && !reducedMotion.value
    ? `rotateX(${rotX.value.toFixed(2)}deg) rotateY(${rotY.value.toFixed(2)}deg) translateZ(8px)`
    : 'rotateX(0deg) rotateY(0deg) translateZ(0px)',
}))

const glareStyle = computed(() => ({
  background: `radial-gradient(320px circle at ${glareX.value}% ${glareY.value}%, rgba(255,255,255,0.22), transparent 60%)`,
}))

onBeforeUnmount(() => {
  if (rafId !== null && import.meta.client) window.cancelAnimationFrame(rafId)
})
</script>

<template>
  <div class="float-wrap h-full" :style="{ '--float-delay': `${-(index % 6) * 0.85}s`, '--float-dur': `${5.4 + (index % 3) * 0.9}s` }">
    <div class="tilt-perspective h-full">
      <article
        ref="cardEl"
        :data-project-slug="project.slug || project.id"
        :data-flip-id="project.slug || project.id"
        :style="tiltStyle"
        :class="[
          'card-3d group relative flex flex-col h-full overflow-hidden rounded-3xl border bg-surface/92 shadow-card cursor-pointer',
          isExpanded ? 'opacity-25 scale-[0.97]' : 'opacity-100',
          isHovered ? 'border-accent/45 shadow-card-hover' : 'border-line/90',
        ]"
        @click="handleCardClick"
        @pointermove="handlePointerMove"
        @pointerleave="handlePointerLeave"
      >
        <!-- Layered specular glare -->
        <div
          class="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
          :class="isHovered ? 'opacity-100' : 'opacity-0'"
          :style="glareStyle"
          aria-hidden="true"
        />

        <!-- Media Layer (popped forward in Z) -->
        <div class="media-3d relative aspect-[16/10] overflow-hidden bg-surface-sunken border-b border-line/80">
          <img
            v-if="project.coverImage && !imgFailed"
            :src="project.coverImage"
            :alt="project.title"
            class="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.06]"
            loading="lazy"
            @error="imgFailed = true"
          />
          <div
            v-else
            :class="`w-full h-full bg-gradient-to-br ${project.gradient} opacity-80 flex items-center justify-center relative`"
          >
            <span class="font-mono text-4xl font-bold tracking-tighter text-white/90 drop-shadow select-none">
              {{ project.title.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase() }}
            </span>
          </div>
          <div :class="`absolute inset-0 bg-gradient-to-br ${project.gradient} opacity-30`" aria-hidden="true" />
          <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/30 via-transparent to-transparent" aria-hidden="true" />

          <!-- Floating 3D depth badge -->
          <span
            class="badge-3d pointer-events-none absolute top-3 right-3 h-8 w-8 rounded-full bg-slate-950/65 text-white backdrop-blur-md flex items-center justify-center opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 transition-all duration-200 ease-spring"
            aria-hidden="true"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M7 17L17 7" />
              <path d="M7 7h10v10" />
            </svg>
          </span>

          <!-- Subtle floating depth pill -->
          <span class="badge-3d absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-slate-950/65 text-white/95 backdrop-blur-md font-mono text-[10px] font-medium tabular-nums">
            <PostsRollingNumber :value="project.techStack?.length || 0" suffix=" stack" />
          </span>
        </div>

        <!-- Body -->
        <div class="relative z-10 flex flex-col flex-1 p-5 sm:p-6">
          <h3 class="type-h3 mb-2 group-hover:text-accent transition-colors">
            <a
              :href="`/projects/${project.slug || project.id}`"
              class="focus:outline-none focus-visible:underline"
              @click="handleOpen"
            >
              {{ project.title }}
            </a>
          </h3>

          <p class="text-sm leading-relaxed text-ink-secondary line-clamp-3 mb-4">
            {{ project.description }}
          </p>

          <div class="flex flex-wrap gap-1.5 mb-5">
            <span v-for="tech in project.techStack.slice(0, 4)" :key="tech" class="ds-chip">
              {{ tech }}
            </span>
            <span v-if="project.techStack.length > 4" class="ds-chip text-ink-muted">
              +{{ project.techStack.length - 4 }}
            </span>
          </div>

          <div class="mt-auto pt-3.5 border-t border-line/70 flex items-center justify-between gap-2">
            <a
              :href="`/projects/${project.slug || project.id}`"
              class="text-sm font-semibold text-ink group-hover:text-accent transition-colors inline-flex items-center gap-1.5"
              @click="handleOpen"
            >
              Preview 3D
              <svg class="w-3.5 h-3.5 ds-arrow-nudge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M7 17L17 7" />
                <path d="M7 7h10v10" />
              </svg>
            </a>

            <div class="flex items-center gap-1">
              <a
                v-if="project.liveUrl"
                :href="project.liveUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="h-9 px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-mono text-ink-muted hover:text-accent hover:bg-surface-sunken transition-colors"
                @click.stop
              >
                Live
                <IconExternalLink class="w-3.5 h-3.5" />
              </a>
              <a
                v-if="project.openSource && project.codeUrl"
                :href="project.codeUrl"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View source code"
                class="h-9 w-9 rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-sunken transition-colors"
                @click.stop
              >
                <IconGithub class="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.tilt-perspective {
  perspective: 1100px;
}

.float-wrap {
  animation: project-float var(--float-dur, 6s) ease-in-out var(--float-delay, 0s) infinite;
}

.float-wrap:hover {
  animation-play-state: paused;
}

.card-3d {
  transform-style: preserve-3d;
  transition:
    transform 320ms cubic-bezier(0.22, 1.15, 0.36, 1),
    box-shadow 280ms ease,
    border-color 220ms ease,
    opacity 220ms ease;
  will-change: transform;
}

.media-3d {
  transform: translateZ(18px);
}

.badge-3d {
  transform: translateZ(38px);
}

@keyframes project-float {
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-7px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .float-wrap {
    animation: none;
  }
  .card-3d {
    transition: none;
    transform: none !important;
  }
  .media-3d,
  .badge-3d {
    transform: none;
  }
}
</style>
