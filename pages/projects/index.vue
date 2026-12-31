<script setup lang="ts">
import type { ProjectItem } from '~/components/projects/ProjectPreviewLayer.vue'
import {
  captureFlipSnapshot,
  playFlipLayout,
  usePrefersReducedMotion,
} from '~/composables/useMotion'

useHead({
  title: 'Projects | Prana Wijaya',
  meta: [
    { name: 'description', content: 'Portfolio of web applications, mobile apps, and automation tools built by Prana Wijaya.' },
    { property: 'og:title', content: 'Projects | Prana Wijaya' },
    { property: 'og:description', content: 'Portfolio of web applications, mobile apps, and automation tools built by Prana Wijaya.' },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: 'https://www.pwijaya.com/projects' },
  ],
})

const reducedMotion = usePrefersReducedMotion()
const { getPortfolioProjects } = await import('~/server/data/portfolioData')
const portfolioProjects: ProjectItem[] = getPortfolioProjects() as ProjectItem[]

const activeCategory = ref<string>('all')
const gridEl = ref<HTMLElement | null>(null)
const tabListEl = ref<HTMLElement | null>(null)
const pillStyle = ref({ transform: 'translateX(0px)', width: '0px', opacity: 0 })

const previewProject = ref<ProjectItem | null>(null)
const previewRect = ref<DOMRect | null>(null)

function matchesCategory(p: ProjectItem, cat: string) {
  if (cat === 'all') return true
  if (cat === 'open-source') return Boolean(p.openSource)
  const hay = `${p.title} ${p.description} ${(p.techStack || []).join(' ')}`.toLowerCase()
  if (cat === 'mobile') return /react native|swift|ios|flutter|android|tv/.test(hay)
  if (cat === 'backend') return /graphql|api|identity|node|golang|go\b|python|php|laravel|java|redis|mysql|postgres|sitemap/.test(hay)
  if (cat === 'web') return /vue|nuxt|react|next|angular|tailwind|portal|dashboard|cms|platform/.test(hay)
  return true
}

const categories = computed(() => [
  { key: 'all', label: 'All', count: portfolioProjects.length },
  { key: 'web', label: 'Web', count: portfolioProjects.filter(p => matchesCategory(p, 'web')).length },
  { key: 'backend', label: 'Backend', count: portfolioProjects.filter(p => matchesCategory(p, 'backend')).length },
  { key: 'mobile', label: 'Mobile', count: portfolioProjects.filter(p => matchesCategory(p, 'mobile')).length },
  { key: 'open-source', label: 'Open source', count: portfolioProjects.filter(p => matchesCategory(p, 'open-source')).length },
].filter(c => c.count > 0 || c.key === 'all'))

const filteredProjects = computed(() =>
  portfolioProjects.filter(p => matchesCategory(p, activeCategory.value))
)

function updatePill() {
  if (!import.meta.client || !tabListEl.value) return
  const btn = tabListEl.value.querySelector<HTMLElement>(`[data-cat="${activeCategory.value}"]`)
  if (!btn) return
  pillStyle.value = {
    transform: `translateX(${btn.offsetLeft}px)`,
    width: `${btn.offsetWidth}px`,
    opacity: 1,
  }
}

function selectCategory(key: string) {
  if (key === activeCategory.value) return
  if (!import.meta.client || reducedMotion.value || !gridEl.value) {
    activeCategory.value = key
    return
  }
  const snap = captureFlipSnapshot(gridEl.value)
  activeCategory.value = key
  nextTick(() => {
    playFlipLayout(gridEl.value, snap, { duration: 300, staggerMs: 16, reduced: reducedMotion.value })
    updatePill()
  })
}

function handleOpenPreview(payload: { project: ProjectItem; rect: DOMRect | null }) {
  previewRect.value = payload.rect
  previewProject.value = payload.project
}

watch(activeCategory, () => nextTick(() => updatePill()))

onMounted(() => {
  nextTick(() => updatePill())
  window.addEventListener('resize', updatePill, { passive: true })
})
onBeforeUnmount(() => {
  if (import.meta.client) window.removeEventListener('resize', updatePill)
})
</script>

<template>
  <div class="ds-container py-8 sm:py-12">
    <header class="max-w-3xl mb-8">
      <p class="ds-reveal type-meta mb-2" style="--stagger: 0ms">
        Selected work · <PostsRollingNumber :value="portfolioProjects.length" suffix=" shipped" />
      </p>
      <h1 class="ds-reveal type-h1 mb-2" style="--stagger: 40ms">
        Projects
      </h1>
      <p class="ds-reveal type-lead" style="--stagger: 80ms">
        Web applications, mobile apps, and internal tools built over the past six years
      </p>
    </header>

    <!-- Sticky filter strip cleanly below h-16 Header -->
    <div class="mb-8 sticky top-16 z-20 -mx-4 px-4 sm:mx-0 sm:px-0 py-2 bg-canvas/95 backdrop-blur-sm">
      <div class="inline-flex max-w-full overflow-x-auto snap-x no-scrollbar p-1 rounded-xl border border-line bg-surface-sunken">
        <div ref="tabListEl" role="tablist" aria-label="Filter projects" class="relative inline-flex items-center gap-1 min-w-max">
          <span
            class="pill-ease pointer-events-none absolute top-0 bottom-0 left-0 rounded-lg bg-ink"
            :style="pillStyle"
            aria-hidden="true"
          />
          <button
            v-for="cat in categories"
            :key="cat.key"
            type="button"
            role="tab"
            :data-cat="cat.key"
            :aria-selected="activeCategory === cat.key"
            :class="[
              'relative z-10 snap-start inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium whitespace-nowrap transition-colors duration-150 ease-out cursor-pointer',
              activeCategory === cat.key
                ? ['text-canvas', pillStyle.opacity === 0 ? 'bg-ink' : '']
                : 'text-ink-secondary hover:text-ink',
            ]"
            @click="selectCategory(cat.key)"
          >
            <span>{{ cat.label }}</span>
            <span class="font-mono text-[11px] opacity-75">
              <PostsRollingNumber :value="cat.count" />
            </span>
          </button>
        </div>
      </div>
    </div>

    <div ref="gridEl">
      <TransitionGroup
        tag="div"
        name="proj-list"
        :duration="{ enter: 240, leave: 150 }"
        class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        <ProjectsFloating3DCard
          v-for="(project, index) in filteredProjects"
          :key="project.slug || project.id"
          :project="project"
          :index="index"
          :is-expanded="previewProject?.id === project.id"
          @open-preview="handleOpenPreview"
        />
      </TransitionGroup>
    </div>

    <ProjectsProjectPreviewLayer
      :project="previewProject"
      :source-rect="previewRect"
      @close="previewProject = null"
      @closed="previewRect = null"
    />
  </div>
</template>

<style scoped>
.pill-ease {
  transition:
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 160ms cubic-bezier(0.22, 1, 0.36, 1);
}

.proj-list-move {
  transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
.proj-list-enter-active {
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.proj-list-leave-active {
  transition: opacity 140ms cubic-bezier(0.22, 1, 0.36, 1), transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}
.proj-list-enter-from,
.proj-list-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

@media (prefers-reduced-motion: reduce) {
  .pill-ease,
  .proj-list-move,
  .proj-list-enter-active,
  .proj-list-leave-active {
    transition: none;
  }
}
</style>
