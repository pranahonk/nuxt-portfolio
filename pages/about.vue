<script setup lang="ts">
import {
  captureFlipSnapshot,
  playFlipLayout,
  usePrefersReducedMotion,
} from '~/composables/useMotion'

const config = useRuntimeConfig()
const reducedMotion = usePrefersReducedMotion()

useSeoMeta({
  title: 'About | Prana Wijaya',
  description: 'Software engineer based in Indonesia with 6+ years building web, mobile, and automation systems.',
  ogTitle: 'About | Prana Wijaya',
  ogType: 'profile',
  ogUrl: 'https://www.pwijaya.com/about',
})

const toolkit = [
  {
    category: 'Frontend',
    items: ['JavaScript/ES6+', 'TypeScript', 'React.js', 'Next.js', 'Vue.js', 'Angular', 'Nuxt.js', 'Tailwind CSS', 'SCSS/Sass', 'GSAP', 'PWA', 'SSR/SSG/ISR'],
  },
  {
    category: 'Backend',
    items: ['Node.js', 'Express.js', 'NestJS', 'PHP/Laravel', 'Python', 'Django', 'Flask', 'C#/.NET', 'Java/Spring'],
  },
  {
    category: 'Database',
    items: ['MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Elasticsearch', 'Firestore', 'Prisma ORM'],
  },
  {
    category: 'Mobile',
    items: ['React Native', 'Flutter/Dart', 'Swift/SwiftUI'],
  },
  {
    category: 'DevOps',
    items: ['Git', 'Docker', 'CI/CD', 'Nginx', 'AWS SES/S3', 'Linux/Bash', 'Ansible', 'RabbitMQ'],
  },
  {
    category: 'AI & Automation',
    items: ['Claude Code', 'Cursor', 'GitHub Copilot', 'OpenAI API', 'Playwright'],
  },
]

const totalSkills = toolkit.reduce((acc, t) => acc + t.items.length, 0)
const activeCategory = ref<string>('all')
const toolkitGridEl = ref<HTMLElement | null>(null)
const tabListEl = ref<HTMLElement | null>(null)
const pillStyle = ref({ transform: 'translateX(0px)', width: '0px', opacity: 0 })

const filteredToolkit = computed(() =>
  activeCategory.value === 'all'
    ? toolkit
    : toolkit.filter(t => t.category === activeCategory.value)
)

function updatePill() {
  if (!import.meta.client || !tabListEl.value) return
  const btn = tabListEl.value.querySelector<HTMLElement>(`[data-tk="${activeCategory.value}"]`)
  if (!btn) return
  pillStyle.value = {
    transform: `translateX(${btn.offsetLeft}px)`,
    width: `${btn.offsetWidth}px`,
    opacity: 1,
  }
}

function selectCategory(cat: string) {
  if (cat === activeCategory.value) return
  if (!import.meta.client || reducedMotion.value || !toolkitGridEl.value) {
    activeCategory.value = cat
    return
  }
  const snap = captureFlipSnapshot(toolkitGridEl.value)
  activeCategory.value = cat
  nextTick(() => {
    playFlipLayout(toolkitGridEl.value, snap, { duration: 420, staggerMs: 20, reduced: reducedMotion.value })
    updatePill()
  })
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
      <header class="max-w-3xl mb-10 sm:mb-12">
        <p class="ds-reveal type-eyebrow mb-3" style="--stagger: 0ms">About</p>
        <h1 class="ds-reveal type-display mb-4" style="--stagger: 50ms">
          A digital builder based in <span class="ds-accent-gradient-text">Indonesia</span>
        </h1>
        <p class="ds-reveal type-lead" style="--stagger: 100ms">
          Versatile Software Engineer, tech polyglot, and product-minded builder turning complex ideas into resilient web and mobile experiences.
        </p>
      </header>

      <!-- Bio Card with Rolling Metrics -->
      <section class="ds-reveal ds-card p-6 sm:p-8 lg:p-10 mb-12 sm:mb-16" style="--stagger: 140ms">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div class="lg:col-span-8 space-y-4">
            <p class="type-body">
              With 6+ years of diverse engineering experience, I bring a practical blend of frontend craft, backend systems, and product intuition. My work across React Native, Swift, Vue/Nuxt, and Node.js has helped scale platforms like Axiata’s Boost Kedai — improving transactional UX, speed, and reliability for real businesses.
            </p>
            <p class="type-body">
              I’m driven by shipping software that feels effortless for users and measurable for teams. Whether designing micro-interactions, automating publishing workflows, or debugging distributed systems, I care deeply about clarity, speed, and maintainability.
            </p>
          </div>

          <div class="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3">
            <div class="rounded-xl bg-surface-sunken border border-line p-4">
              <p class="type-meta mb-1">Experience</p>
              <p class="text-xl font-bold font-mono text-ink tabular-nums">
                <PostsRollingNumber :value="6" suffix="+ years" :roll-on-mount="true" />
              </p>
            </div>
            <div class="rounded-xl bg-surface-sunken border border-line p-4">
              <p class="type-meta mb-1">Technologies</p>
              <p class="text-xl font-bold font-mono text-ink tabular-nums">
                <PostsRollingNumber :value="totalSkills" suffix=" skills" :roll-on-mount="true" />
              </p>
            </div>
            <div class="rounded-xl bg-surface-sunken border border-line p-4 col-span-2 lg:col-span-1">
              <p class="type-meta mb-1">Status</p>
              <p class="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                <span class="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
                Open to thoughtful collaborations
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- Technical Toolkit with Sliding Pill Filter + FLIP -->
      <section class="mb-12 sm:mb-16">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p class="type-eyebrow mb-2">Capabilities</p>
            <h2 class="type-h2">Technical Toolkit</h2>
          </div>

          <div class="inline-flex max-w-full overflow-x-auto snap-x no-scrollbar p-1 rounded-xl border border-line bg-surface/85">
            <div ref="tabListEl" role="tablist" aria-label="Filter toolkit" class="relative inline-flex items-center gap-1 min-w-max">
              <span
                class="pill-spring pointer-events-none absolute top-0 bottom-0 left-0 rounded-lg bg-ink"
                :style="pillStyle"
                aria-hidden="true"
              />
              <button
                type="button"
                role="tab"
                data-tk="all"
                :aria-selected="activeCategory === 'all'"
                :class="['relative z-10 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors', activeCategory === 'all' ? ['text-canvas', pillStyle.opacity === 0 ? 'bg-ink' : ''] : 'text-ink-secondary hover:text-ink']"
                @click="selectCategory('all')"
              >
                All
              </button>
              <button
                v-for="tool in toolkit"
                :key="tool.category"
                type="button"
                role="tab"
                :data-tk="tool.category"
                :aria-selected="activeCategory === tool.category"
                :class="['relative z-10 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors', activeCategory === tool.category ? ['text-canvas', pillStyle.opacity === 0 ? 'bg-ink' : ''] : 'text-ink-secondary hover:text-ink']"
                @click="selectCategory(tool.category)"
              >
                {{ tool.category }}
              </button>
            </div>
          </div>
        </div>

        <div ref="toolkitGridEl">
          <TransitionGroup
            tag="div"
            name="tk-list"
            class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6"
          >
            <div
              v-for="tool in filteredToolkit"
              :key="tool.category"
              :data-flip-id="tool.category"
              class="ds-card ds-card-interactive p-6"
            >
              <div class="flex items-center justify-between mb-4">
                <h3 class="type-h3">{{ tool.category }}</h3>
                <span class="type-meta">
                  <PostsRollingNumber :value="tool.items.length" />
                </span>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <span v-for="item in tool.items" :key="item" class="ds-chip">
                  {{ item }}
                </span>
              </div>
            </div>
          </TransitionGroup>
        </div>
      </section>

      <!-- Contact CTA Card -->
      <section class="ds-card p-6 sm:p-8 lg:p-10">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p class="type-eyebrow mb-2">Get In Touch</p>
            <h2 class="type-h2 mb-2">Let’s build something meaningful</h2>
            <p class="type-body">Reach out directly for engineering work, architecture chats, or product collaborations.</p>
          </div>

          <div class="flex flex-col sm:flex-row gap-3 shrink-0">
            <a href="mailto:pranajobs@hotmail.com" class="ds-btn-primary">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-10 6L2 7" />
              </svg>
              Email me
            </a>
            <a
              v-if="config.public.devTwitterLink"
              :href="config.public.devTwitterLink"
              target="_blank"
              rel="noopener noreferrer"
              class="ds-btn-secondary"
            >
              <IconTwitter class="w-4 h-4" />
              DM on Twitter
            </a>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.pill-spring {
  transition:
    transform 360ms cubic-bezier(0.34, 1.32, 0.64, 1),
    width 300ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 180ms ease;
}
.tk-list-move {
  transition: transform 400ms cubic-bezier(0.22, 1.12, 0.36, 1);
}
.tk-list-enter-active {
  transition: opacity 280ms ease, transform 340ms cubic-bezier(0.22, 1.16, 0.36, 1);
}
.tk-list-leave-active {
  transition: opacity 150ms ease, transform 170ms cubic-bezier(0.4, 0, 1, 1);
}
.tk-list-enter-from,
.tk-list-leave-to {
  opacity: 0;
  transform: scale(0.95);
}
.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

@media (prefers-reduced-motion: reduce) {
  .pill-spring,
  .tk-list-move,
  .tk-list-enter-active,
  .tk-list-leave-active {
    transition: none;
  }
}
</style>
