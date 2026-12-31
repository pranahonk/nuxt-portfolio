<script setup lang="ts">
import { getPortfolioProjects } from '~/server/data/portfolioData'

const route = useRoute()
const projectSlug = route.params.slug as string

const projects = getPortfolioProjects()
const project = ref(projects.find(p => (p as any).slug === projectSlug))

if (!project.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Project Not Found',
  })
}

const selectedImage = ref('')
const selectedImageIndex = ref(0)
const isModalOpen = ref(false)
const coverFailed = ref(false)

const openImageModal = (image: string, index: number) => {
  selectedImage.value = image
  selectedImageIndex.value = index
  isModalOpen.value = true
  if (import.meta.client) document.body.style.overflow = 'hidden'
}

const closeImageModal = () => {
  isModalOpen.value = false
  if (import.meta.client) document.body.style.overflow = ''
}

const nextImage = () => {
  if (project.value?.images && selectedImageIndex.value < project.value.images.length - 1) {
    selectedImageIndex.value++
    selectedImage.value = project.value.images[selectedImageIndex.value]
  }
}

const prevImage = () => {
  if (project.value?.images && selectedImageIndex.value > 0) {
    selectedImageIndex.value--
    selectedImage.value = project.value.images[selectedImageIndex.value]
  }
}

const handleKeydown = (event: KeyboardEvent) => {
  if (!isModalOpen.value) return
  if (event.key === 'Escape') closeImageModal()
  if (event.key === 'ArrowRight') nextImage()
  if (event.key === 'ArrowLeft') prevImage()
}

onMounted(() => document.addEventListener('keydown', handleKeydown))
onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
  if (import.meta.client) document.body.style.overflow = ''
})

const canonicalUrl = `https://www.pwijaya.com/projects/${projectSlug}`
useHead({
  title: `${project.value?.title} | Prana Wijaya`,
  meta: [
    { name: 'description', content: project.value?.description || 'Project details' },
    { property: 'og:title', content: `${project.value?.title} | Prana Wijaya` },
    { property: 'og:description', content: project.value?.description || 'Project details' },
    { property: 'og:image', content: project.value?.coverImage || 'https://www.pwijaya.com/logo.png' },
    { property: 'og:url', content: canonicalUrl },
    { property: 'og:type', content: 'website' },
  ],
  link: [{ rel: 'canonical', href: canonicalUrl }],
})
</script>

<template>
  <div v-if="project" class="ds-container py-8 sm:py-12 pb-28 sm:pb-16">
    <div class="mb-6 ds-reveal" style="--stagger: 0ms">
      <NuxtLink to="/projects" class="ds-btn-ghost px-0 hover:px-3">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        <span>All projects</span>
      </NuxtLink>
    </div>

    <header class="mb-10 sm:mb-12 ds-reveal" style="--stagger: 40ms">
      <div class="relative h-56 sm:h-72 md:h-96 rounded-xl overflow-hidden border border-line bg-surface-sunken mb-6">
        <img
          v-if="project.coverImage && !coverFailed"
          :src="project.coverImage"
          :alt="project.title"
          class="w-full h-full object-cover object-top"
          width="1024"
          height="384"
          loading="eager"
          @error="coverFailed = true"
        />
        <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" aria-hidden="true" />
        <div class="absolute inset-x-0 bottom-0 p-6 sm:p-8">
          <p class="font-mono text-xs text-white/75 mb-2">Case study</p>
          <h1 class="text-2xl sm:text-4xl font-medium tracking-tight text-white leading-tight">
            {{ project.title }}
          </h1>
        </div>
      </div>

      <div class="hidden sm:flex flex-wrap items-center gap-3">
        <a
          v-if="project.liveUrl"
          :href="project.liveUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="ds-btn-primary group"
        >
          <span>Live site</span>
          <IconExternalLink class="w-4 h-4 ds-arrow-nudge" />
        </a>
        <a
          v-if="project.openSource && project.codeUrl"
          :href="project.codeUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="ds-btn-secondary"
        >
          <IconGithub class="w-4 h-4" />
          <span>View source</span>
        </a>
      </div>
    </header>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
      <div class="lg:col-span-8 space-y-10">
        <section>
          <p class="type-meta mb-1">Overview</p>
          <h2 class="type-h2 mb-3">Project overview</h2>
          <p class="type-body text-base">
            {{ project.fullDescription }}
          </p>
        </section>

        <section v-if="project.images?.length">
          <p class="type-meta mb-1">Gallery</p>
          <h2 class="type-h2 mb-4">Screenshots</h2>
          <div class="flex overflow-x-auto snap-x snap-mandatory gap-4 -mx-4 px-4 pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible sm:mx-0 sm:px-0 sm:pb-0 no-scrollbar">
            <button
              v-for="(image, index) in project.images"
              :key="index"
              type="button"
              class="ds-card ds-card-interactive group relative overflow-hidden aspect-[16/10] w-[82vw] max-w-[336px] shrink-0 snap-center sm:w-auto sm:max-w-none cursor-pointer text-left"
              @click="openImageModal(image, index)"
            >
              <img
                :src="image"
                :alt="`${project.title} screenshot ${index + 1}`"
                class="w-full h-full object-cover object-top"
                width="480"
                height="300"
                loading="lazy"
              />
            </button>
          </div>
        </section>

        <section v-if="project.features?.length">
          <p class="type-meta mb-1">Highlights</p>
          <h2 class="type-h2 mb-4">Key features</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              v-for="(feature, index) in project.features"
              :key="index"
              class="ds-card p-4 flex items-start gap-3"
            >
              <svg class="w-4 h-4 shrink-0 text-accent mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <p class="text-sm leading-relaxed text-ink-secondary">{{ feature }}</p>
            </div>
          </div>
        </section>

        <section v-if="project.challenges?.length">
          <p class="type-meta text-danger mb-1">Friction</p>
          <h2 class="type-h2 mb-4">Challenges &amp; solutions</h2>
          <div class="space-y-3">
            <div
              v-for="(challenge, index) in project.challenges"
              :key="index"
              class="p-4 rounded-lg border border-line border-l-2 border-l-danger bg-surface"
            >
              <p class="text-sm leading-relaxed text-ink-secondary">{{ challenge }}</p>
            </div>
          </div>
        </section>

        <section v-if="project.learnings?.length">
          <p class="type-meta text-success mb-1">Takeaways</p>
          <h2 class="type-h2 mb-4">What I learned</h2>
          <div class="space-y-3">
            <div
              v-for="(learning, index) in project.learnings"
              :key="index"
              class="p-4 rounded-lg border border-line border-l-2 border-l-success bg-surface"
            >
              <p class="text-sm leading-relaxed text-ink-secondary">{{ learning }}</p>
            </div>
          </div>
        </section>
      </div>

      <aside class="lg:col-span-4">
        <div class="lg:sticky lg:top-24 space-y-5">
          <div class="ds-card p-6">
            <p class="type-meta mb-1">Stack</p>
            <h3 class="type-h3 mb-4">Technologies</h3>
            <div class="flex flex-wrap gap-1.5">
              <span v-for="tech in project.techStack || []" :key="tech" class="ds-chip">
                {{ tech }}
              </span>
            </div>
          </div>

          <div class="ds-card p-6 space-y-3">
            <h3 class="type-h3 mb-2">Links</h3>
            <a
              v-if="project.liveUrl"
              :href="project.liveUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="ds-btn-primary w-full"
            >
              <span>Open live site</span>
              <IconExternalLink class="w-4 h-4" />
            </a>
            <a
              v-if="project.openSource && project.codeUrl"
              :href="project.codeUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="ds-btn-secondary w-full"
            >
              <IconGithub class="w-4 h-4" />
              <span>View source code</span>
            </a>
          </div>
        </div>
      </aside>
    </div>

    <!-- Mobile thumb-zone action bar -->
    <div class="sm:hidden fixed bottom-[calc(88px+env(safe-area-inset-bottom))] left-4 right-4 z-30 pointer-events-none">
      <div class="pointer-events-auto mx-auto max-w-md flex items-center gap-2 p-1 rounded-xl border border-line-strong bg-surface/95 backdrop-blur-sm shadow-dock dark:shadow-none">
        <NuxtLink to="/projects" class="ds-btn-secondary h-11 min-h-[44px] px-4 text-xs shrink-0">
          Back
        </NuxtLink>
        <a
          v-if="project.liveUrl"
          :href="project.liveUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="ds-btn-primary flex-1 h-11 min-h-[44px] text-xs"
        >
          <span>Live site</span>
          <IconExternalLink class="w-4 h-4" />
        </a>
        <a
          v-if="project.openSource && project.codeUrl"
          :href="project.codeUrl"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="View source code"
          class="ds-btn-secondary h-11 min-h-[44px] w-11 px-0 shrink-0"
        >
          <IconGithub class="w-4 h-4" />
        </a>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="modal-fade">
        <div
          v-if="isModalOpen"
          class="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          @click="closeImageModal"
        >
          <div class="fixed top-4 left-1/2 -translate-x-1/2 z-[121] px-3 py-1 rounded-md bg-white/15 text-white text-xs font-mono tabular-nums">
            {{ selectedImageIndex + 1 }} / {{ project.images?.length || 0 }}
          </div>
          <button
            type="button"
            class="fixed top-4 right-4 z-[121] h-10 w-10 rounded-lg bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer"
            aria-label="Close image"
            @click="closeImageModal"
          >
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>

          <button
            v-if="project.images && selectedImageIndex > 0"
            type="button"
            class="fixed left-4 bottom-6 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-[121] h-11 w-11 rounded-lg bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer"
            aria-label="Previous image"
            @click.stop="prevImage"
          >
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <button
            v-if="project.images && selectedImageIndex < project.images.length - 1"
            type="button"
            class="fixed right-4 bottom-6 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-[121] h-11 w-11 rounded-lg bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center transition-colors duration-150 ease-out cursor-pointer"
            aria-label="Next image"
            @click.stop="nextImage"
          >
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>

          <img
            :src="selectedImage"
            :alt="`${project.title} screenshot ${selectedImageIndex + 1}`"
            class="max-w-full max-h-[85vh] object-contain rounded-xl"
            @click.stop
          />
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .modal-fade-enter-active,
  .modal-fade-leave-active {
    transition: none;
  }
}
</style>
