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
    { name: 'description', content: 'Explore my portfolio of projects, from web applications to mobile apps and automation tools.' },
    { property: 'og:title', content: 'Projects | Prana Wijaya' },
    { property: 'og:description', content: 'Explore my portfolio of projects, from web applications to mobile apps and automation tools.' },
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
  { key: 'open-source', label: 'Open Source', count: portfolioProjects.filter(p => matchesCategory(p, 'open-source')).length },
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
    playFlipLayout(gridEl.value, snap, { duration: 460, staggerMs: 18, reduced: reducedMotion.value })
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
  <div class="relative overflow-x-clip">
    <div
      class="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] max-w-[140vw] h-[340px] rounded-full bg-gradient-to-b from-indigo-500/10 via-violet-500/5 to-transparent dark:from-indigo-500/15 dark:via-violet-500/5 blur-3xl -z-0"
      aria-hidden="true"
    />

    <div class="relative z-10 ds-container py-10 sm:py-16">
      <!-- Page Header -->
      <header class="max-w-3xl mb-8 sm:mb-10">
        <div class="ds-reveal flex flex-wrap items-center gap-3 mb-3" style="--stagger: 0ms">
          <span class="type-eyebrow">Selected Work</span>
          <span class="type-meta">· <PostsRollingNumber :value="portfolioProjects.length" suffix=" shipped" :roll-on-mount="true" /></span>
        </div>
        <h1 class="ds-reveal type-display mb-4" style="--stagger: 50ms">
          My <span class="ds-accent-gradient-text">Projects</span>
        </h1>
        <p class="ds-reveal type-lead" style="--stagger: 100ms">
          Things I’ve built so far — hover any card for 3D depth, click to expand into a preview layer.
        </p>
      </header>

      <!-- Sliding Spring Filter Strip (Scroll-snap on mobile) -->
      <div class="ds-reveal mb-8 sticky top-14 sm:top-16 z-20 -mx-4 px-4 sm:mx-0 sm:px-0 py-2 bg-canvas/80 backdrop-blur-lg" style="--stagger: 140ms">
        <div class="inline-flex max-w-full overflow-x-auto snap-x no-scrollbar p-1.5 rounded-2xl border border-line/90 bg-surface/85 backdrop-blur-xl shadow-sm">
          <div ref="tabListEl" role="tablist" aria-label="Filter projects" class="relative inline-flex items-center gap-1 min-w-max">
            <span
              class="pill-spring pointer-events-none absolute top-0 bottom-0 left-0 rounded-xl bg-ink shadow-sm"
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
                'relative z-10 snap-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer',
                activeCategory === cat.key
                  ? ['text-canvas', pillStyle.opacity === 0 ? 'bg-ink' : '']
                  : 'text-ink-secondary hover:text-ink',
              ]"
              @click="selectCategory(cat.key)"
            >
              <span>{{ cat.label }}</span>
              <span class="font-mono text-[10px] opacity-70">
                <PostsRollingNumber :value="cat.count" />
              </span>
            </button>
          </div>
        </div>
      </div>

      <!-- Floating 3D Grid with FLIP + Exit Transitions -->
      <div ref="gridEl">
        <TransitionGroup
          tag="div"
          name="proj-list"
          :duration="{ enter: 360, leave: 180 }"
          class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7"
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
    </div>

    <!-- Shared-element Project Preview Growth Layer -->
    <ProjectsProjectPreviewLayer
      :project="previewProject"
      :source-rect="previewRect"
      @close="previewProject = null"
      @closed="previewRect = null"
    />
  </div>
</template>

<style scoped>
.pill-spring {
  transition:
    transform 380ms cubic-bezier(0.34, 1.32, 0.64, 1),
    width 320ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 180ms ease;
}

.proj-list-move {
  transition: transform 420ms cubic-bezier(0.22, 1.12, 0.36, 1);
}
.proj-list-enter-active {
  transition: opacity 320ms ease, transform 380ms cubic-bezier(0.22, 1.16, 0.36, 1);
}
.proj-list-leave-active {
  animation: none !important;
  transition: opacity 150ms ease, transform 170ms cubic-bezier(0.4, 0, 1, 1);
  pointer-events: none;
}
.proj-list-enter-from {
  opacity: 0;
  transform: translateY(14px) scale(0.96);
}
.proj-list-leave-to {
  opacity: 0;
  transform: scale(0.92);
}

.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

@media (prefers-reduced-motion: reduce) {
  .pill-spring,
  .proj-list-move,
  .proj-list-enter-active,
  .proj-list-leave-active {
    transition: none;
  }
}
</style>
