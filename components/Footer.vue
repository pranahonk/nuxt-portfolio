<script setup lang="ts">
const config = useRuntimeConfig()
const route = useRoute()
const hasDetailBar = computed(() => /^\/(posts|projects)\/[^/]+/.test(route.path))
</script>

<template>
  <footer
    :class="[
      'border-t border-line bg-canvas mt-16 sm:mt-20',
      hasDetailBar
        ? 'pb-[calc(10rem+env(safe-area-inset-bottom))] sm:pb-0'
        : 'pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-0',
    ]"
  >
    <div class="ds-container py-8 sm:py-10">
      <div class="flex flex-col sm:flex-row items-center justify-between gap-6 sm:pr-16 xl:pr-0">
        <div class="flex flex-col items-center sm:items-start gap-2 text-center sm:text-left">
          <p class="type-meta">
            © {{ new Date().getFullYear() }} {{ config.public.githubUsername || 'pranahonk' }} · Built in Indonesia
          </p>
          <div class="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-xs text-ink-muted">
            <a
              class="hover:text-ink transition-colors duration-150 ease-out underline underline-offset-4 decoration-line-strong hover:decoration-ink-muted"
              href="https://github.com/pranahonk/nuxt-portfolio"
              target="_blank"
              rel="noopener noreferrer"
            >
              Source on GitHub
            </a>
            <NuxtLink to="/privacy-policy" class="hover:text-ink transition-colors duration-150 ease-out">
              Privacy
            </NuxtLink>
            <NuxtLink to="/posts" class="hover:text-ink transition-colors duration-150 ease-out">
              Posts
            </NuxtLink>
            <NuxtLink to="/projects" class="hover:text-ink transition-colors duration-150 ease-out">
              Projects
            </NuxtLink>
          </div>
        </div>

        <Social />
      </div>
    </div>
  </footer>
</template>
