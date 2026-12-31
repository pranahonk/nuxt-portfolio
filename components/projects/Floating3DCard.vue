<script setup lang="ts">
import type { ProjectItem } from '~/components/projects/ProjectPreviewLayer.vue'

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

const cardEl = ref<HTMLElement | null>(null)
const imgFailed = ref(false)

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

const monogram = computed(() =>
  props.project.title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase()
)
</script>

<template>
  <article
    ref="cardEl"
    :data-project-slug="project.slug || project.id"
    :data-flip-id="project.slug || project.id"
    :class="[
      'ds-card ds-card-interactive group relative flex flex-col h-full overflow-hidden cursor-pointer',
      isExpanded ? 'opacity-40' : 'opacity-100',
    ]"
    @click="handleCardClick"
  >
    <!-- Crisp straight-on screenshot frame -->
    <div class="relative aspect-[16/10] overflow-hidden bg-surface-sunken border-b border-line">
      <img
        v-if="project.coverImage && !imgFailed"
        :src="project.coverImage"
        :alt="project.title"
        class="w-full h-full object-cover object-top"
        loading="lazy"
        @error="imgFailed = true"
      />
      <div
        v-else
        class="w-full h-full bg-surface-sunken flex items-center justify-center"
      >
        <span class="font-mono text-2xl font-medium tracking-tight text-ink-muted select-none">
          {{ monogram }}
        </span>
      </div>
    </div>

    <!-- Body -->
    <div class="flex flex-col flex-1 p-5">
      <h3 class="type-h3 mb-2 group-hover:text-accent transition-colors duration-150 ease-out">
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

      <div class="flex flex-wrap gap-1.5 mb-4">
        <span v-for="tech in project.techStack.slice(0, 4)" :key="tech" class="ds-chip">
          {{ tech }}
        </span>
        <span v-if="project.techStack.length > 4" class="ds-chip text-ink-muted">
          +{{ project.techStack.length - 4 }}
        </span>
      </div>

      <div class="mt-auto pt-3 border-t border-line flex items-center justify-between gap-2">
        <a
          :href="`/projects/${project.slug || project.id}`"
          class="text-sm font-medium text-ink group-hover:text-accent transition-colors duration-150 ease-out inline-flex items-center gap-1"
          @click="handleOpen"
        >
          <span>View details</span>
          <svg class="w-4 h-4 ds-arrow-nudge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
            class="h-8 px-2 rounded-md inline-flex items-center gap-1 text-xs font-mono text-ink-muted hover:text-ink hover:bg-surface-sunken transition-colors duration-150 ease-out"
            @click.stop
          >
            <span>Live</span>
            <IconExternalLink class="w-3.5 h-3.5" />
          </a>
          <a
            v-if="project.openSource && project.codeUrl"
            :href="project.codeUrl"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View source code"
            class="h-8 w-8 rounded-md inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-sunken transition-colors duration-150 ease-out"
            @click.stop
          >
            <IconGithub class="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  </article>
</template>
