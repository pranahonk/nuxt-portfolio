<script setup lang="ts">
import type { ProjectItem } from '~/components/projects/ProjectPreviewLayer.vue'

const { getPortfolioProjects } = await import('~/server/data/portfolioData')
const portfolioProjects: ProjectItem[] = getPortfolioProjects() as ProjectItem[]

const previewProject = ref<ProjectItem | null>(null)
const previewRect = ref<DOMRect | null>(null)

function handleOpenPreview(payload: { project: ProjectItem; rect: DOMRect | null }) {
  previewRect.value = payload.rect
  previewProject.value = payload.project
}
</script>

<template>
  <section id="projects" class="ds-section">
    <!-- Section Header -->
    <div data-gsap="section-head" class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
      <div>
        <div class="flex items-center gap-2.5 mb-2">
          <span class="type-eyebrow">Selected Work</span>
          <span class="type-meta">· <PostsRollingNumber :value="portfolioProjects.length" suffix=" built" :roll-on-mount="true" /></span>
        </div>
        <h2 class="type-h2">Projects</h2>
        <p class="type-lead mt-1.5">Things I’ve built so far — hover to tilt in 3D, click to expand.</p>
        <p class="text-xs font-mono text-ink-muted mt-1 md:hidden">Swipe horizontally →</p>
      </div>

      <NuxtLink to="/projects" class="ds-btn-ghost group self-start sm:self-auto px-0 sm:px-3">
        <span>View all projects</span>
        <svg class="w-4 h-4 ds-arrow-nudge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M7 17L17 7" />
          <path d="M7 7h10v10" />
        </svg>
      </NuxtLink>
    </div>

    <!-- Scroll-snap Carousel on Mobile -> Floating 3D Grid on Desktop -->
    <div
      data-gsap="stagger-grid"
      class="flex overflow-x-auto snap-x snap-mandatory gap-5 -mx-4 px-4 pt-3 pb-6 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-7 md:overflow-visible md:mx-0 md:px-0 md:pt-2 md:pb-2 no-scrollbar"
    >
      <div
        v-for="(project, index) in portfolioProjects"
        :key="project.slug || project.id"
        data-gsap="stagger-card"
        class="w-[84vw] max-w-[340px] shrink-0 snap-center md:w-auto md:max-w-none"
      >
        <ProjectsFloating3DCard
          :project="project"
          :index="index"
          :is-expanded="previewProject?.id === project.id"
          @open-preview="handleOpenPreview"
        />
      </div>
    </div>

    <!-- Shared-element Project Preview Growth Layer -->
    <ProjectsProjectPreviewLayer
      :project="previewProject"
      :source-rect="previewRect"
      @close="previewProject = null"
      @closed="previewRect = null"
    />
  </section>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
</style>
