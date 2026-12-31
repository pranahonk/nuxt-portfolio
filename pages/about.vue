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
    category: 'AI & automation',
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
    playFlipLayout(toolkitGridEl.value, snap, { duration: 280, staggerMs: 16, reduced: reducedMotion.value })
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
  <div class="ds-container py-8 sm:py-12">
    <header class="max-w-3xl mb-10">
      <p class="ds-reveal type-meta mb-2" style="--stagger: 0ms">About</p>
      <h1 class="ds-reveal type-h1 mb-3" style="--stagger: 40ms">
        Software engineer based in Indonesia
      </h1>
      <p class="ds-reveal type-lead" style="--stagger: 80ms">
        Six years building web applications, mobile products, and internal automation systems.
      </p>
    </header>

    <section class="ds-reveal ds-card p-6 sm:p-8 mb-12" style="--stagger: 120ms">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div class="lg:col-span-8 space-y-4">
          <p class="type-body">
            With 6+ years of engineering experience across frontend interfaces, backend APIs, and mobile apps, I focus on practical software that stays maintainable as teams grow. My work across React Native, Swift, Vue/Nuxt, and Node.js helped scale platforms like Axiata’s Boost Kedai.
          </p>
          <p class="type-body">
            Outside client work, I automate publishing pipelines, maintain this Notion-backed archive, and build small tools in TypeScript, Python, and Rust.
          </p>
        </div>

        <div class="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3">
          <div class="rounded-lg bg-surface-sunken border border-line p-4">
            <p class="type-meta mb-1">Experience</p>
            <p class="text-xl font-medium font-mono text-ink tabular-nums">
              <PostsRollingNumber :value="6" suffix="+ years" />
            </p>
          </div>
          <div class="rounded-lg bg-surface-sunken border border-line p-4">
            <p class="type-meta mb-1">Technologies</p>
            <p class="text-xl font-medium font-mono text-ink tabular-nums">
              <PostsRollingNumber :value="totalSkills" suffix=" skills" />
            </p>
          </div>
          <div class="rounded-lg bg-surface-sunken border border-line p-4 col-span-2 lg:col-span-1">
            <p class="type-meta mb-1">Availability</p>
            <p class="inline-flex items-center gap-2 text-sm font-medium text-ink">
              <span class="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
              Open to collaborations
            </p>
          </div>
        </div>
      </div>
    </section>

    <section class="mb-12">
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p class="type-meta mb-1">Capabilities</p>
          <h2 class="type-h2">Technical toolkit</h2>
        </div>

        <div class="inline-flex max-w-full overflow-x-auto snap-x no-scrollbar p-1 rounded-xl border border-line bg-surface-sunken">
          <div ref="tabListEl" role="tablist" aria-label="Filter toolkit" class="relative inline-flex items-center gap-1 min-w-max">
            <span
              class="pill-ease pointer-events-none absolute top-0 bottom-0 left-0 rounded-lg bg-ink"
              :style="pillStyle"
              aria-hidden="true"
            />
            <button
              type="button"
              role="tab"
              data-tk="all"
              :aria-selected="activeCategory === 'all'"
              :class="['relative z-10 px-3 h-8 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 ease-out', activeCategory === 'all' ? ['text-canvas', pillStyle.opacity === 0 ? 'bg-ink' : ''] : 'text-ink-secondary hover:text-ink']"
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
              :class="['relative z-10 px-3 h-8 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 ease-out', activeCategory === tool.category ? ['text-canvas', pillStyle.opacity === 0 ? 'bg-ink' : ''] : 'text-ink-secondary hover:text-ink']"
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
          class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          <div
            v-for="tool in filteredToolkit"
            :key="tool.category"
            :data-flip-id="tool.category"
            class="ds-card p-6"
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

    <section class="ds-card p-6 sm:p-8">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p class="type-meta mb-1">Contact</p>
          <h2 class="type-h2 mb-1">Get in touch</h2>
          <p class="type-body">Reach out for engineering work, architecture reviews, or project inquiries.</p>
        </div>

        <div class="flex flex-col sm:flex-row gap-3 shrink-0">
          <a href="mailto:pranajobs@hotmail.com" class="ds-btn-primary">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m22 7-10 6L2 7" />
            </svg>
            <span>Email me</span>
          </a>
          <a
            v-if="config.public.devTwitterLink"
            :href="config.public.devTwitterLink"
            target="_blank"
            rel="noopener noreferrer"
            class="ds-btn-secondary"
          >
            <IconTwitter class="w-4 h-4" />
            <span>Message on Twitter</span>
          </a>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.pill-ease {
  transition:
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 160ms cubic-bezier(0.22, 1, 0.36, 1);
}
.tk-list-move {
  transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
.tk-list-enter-active {
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.tk-list-leave-active {
  transition: opacity 140ms cubic-bezier(0.22, 1, 0.36, 1), transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
}
.tk-list-enter-from,
.tk-list-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
.no-scrollbar::-webkit-scrollbar { display: none; }
.no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

@media (prefers-reduced-motion: reduce) {
  .pill-ease,
  .tk-list-move,
  .tk-list-enter-active,
  .tk-list-leave-active {
    transition: none;
  }
}
</style>
