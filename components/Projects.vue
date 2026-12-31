<script setup lang="ts">
import type { ProjectItem } from '~/components/projects/ProjectPreviewLayer.vue'

const { getPortfolioProjects } = await import('~/server/data/portfolioData')
const allProjects: ProjectItem[] = getPortfolioProjects() as ProjectItem[]
const featuredProjects = allProjects.slice(0, 6)

const previewProject = ref<ProjectItem | null>(null)
const previewRect = ref<DOMRect | null>(null)

function handleOpenPreview(payload: { project: ProjectItem; rect: DOMRect | null }) {
  previewRect.value = payload.rect
  previewProject.value = payload.project
}
</script>

<template>
  <section id="projects" class="ds-section border-t border-line">
    <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
      <div>
        <p class="type-meta mb-1">
          Selected work · <PostsRollingNumber :value="allProjects.length" suffix=" total" />
        </p>
        <h2 class="type-h2">Projects</h2>
        <p class="type-body mt-1">Web, mobile, and enterprise systems built over the years.</p>
      </div>

      <NuxtLink to="/projects" class="ds-btn-ghost group self-start sm:self-auto px-0 sm:px-3">
        <span>View all {{ allProjects.length }} projects</span>
        <svg class="w-4 h-4 ds-arrow-nudge" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M7 17L17 7" />
          <path d="M7 7h10v10" />
        </svg>
      </NuxtLink>
    </div>

    <div class="flex overflow-x-auto snap-x snap-mandatory gap-4 -mx-4 px-4 pb-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 md:overflow-visible md:mx-0 md:px-0 md:pb-0 no-scrollbar">
      <div
        v-for="(project, index) in featuredProjects"
        :key="project.slug || project.id"
        class="w-[84vw] max-w-[336px] shrink-0 snap-center md:w-auto md:max-w-none"
      >
        <ProjectsFloating3DCard
          :project="project"
          :index="index"
          :is-expanded="previewProject?.id === project.id"
          @open-preview="handleOpenPreview"
        />
      </div>
    </div>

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
