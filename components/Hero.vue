<script setup lang="ts">
import avatar from '~/assets/image/avatar-transparent.png'

const config = useRuntimeConfig()
const rawBio = computed(() => config.public.devDescription || '')
const displayBio = computed(() => {
  const cleaned = rawBio.value
    .replace(/\bJavascript\b/g, 'JavaScript')
    .replace(/\ba passionate\s+/i, '')
    .trim()
  if (!cleaned) {
    return 'Building web, mobile, and automation software from Indonesia.'
  }
  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
  return capitalized.endsWith('.') ? capitalized : `${capitalized}.`
})
</script>

<template>
  <section class="pt-8 pb-10 sm:pt-20 sm:pb-16">
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
      <!-- Copy Column -->
      <div class="lg:col-span-7 order-2 lg:order-1 text-center lg:text-left">
        <p class="ds-reveal type-meta mb-3" style="--stagger: 0ms">
          Indonesia · {{ (config.public.devRole || 'Full-stack engineer').trim() }}
        </p>

        <h1 class="ds-reveal type-display mb-3 sm:mb-4" style="--stagger: 40ms">
          {{ config.public.devName || 'Prana Wijaya' }}
        </h1>

        <p class="ds-reveal type-lead max-w-xl mx-auto lg:mx-0 mb-5 sm:mb-6" style="--stagger: 80ms">
          {{ displayBio }}
        </p>

        <div class="ds-reveal flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1 mb-6 type-meta" style="--stagger: 120ms">
          <span class="text-ink font-medium"><PostsRollingNumber :value="6" suffix="+" /> <span class="text-ink-muted font-normal">years shipping</span></span>
          <span aria-hidden="true" class="text-line-strong">·</span>
          <span class="text-ink font-medium"><PostsRollingNumber :value="24" /> <span class="text-ink-muted font-normal">projects</span></span>
          <span aria-hidden="true" class="text-line-strong hidden sm:inline">·</span>
          <span class="text-ink-muted hidden sm:inline">Web, mobile, automation</span>
        </div>

        <div class="ds-reveal grid grid-cols-2 sm:flex sm:flex-row items-center justify-center lg:justify-start gap-3 mb-5 sm:mb-6" style="--stagger: 160ms">
          <NuxtLink to="/projects" class="ds-btn-primary group px-4 sm:px-5 text-sm whitespace-nowrap">
            View projects
            <svg class="w-4 h-4 ds-arrow-nudge shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M7 17L17 7" />
              <path d="M7 7h10v10" />
            </svg>
          </NuxtLink>

          <NuxtLink to="/posts" class="ds-btn-secondary px-4 sm:px-5 text-sm whitespace-nowrap">
            Read posts
          </NuxtLink>
        </div>

        <div class="ds-reveal flex justify-center lg:justify-start" style="--stagger: 200ms">
          <Social />
        </div>
      </div>

      <!-- Avatar Column -->
      <div class="lg:col-span-5 order-1 lg:order-2 flex justify-center lg:justify-end ds-reveal" style="--stagger: 60ms">
        <div class="rounded-full p-1 bg-surface border border-line shadow-card dark:shadow-none">
          <img
            class="rounded-full h-28 w-28 sm:h-48 sm:w-48 lg:h-56 lg:w-56 object-cover"
            :src="avatar"
            :alt="config.public.devName || 'Prana Wijaya'"
            width="224"
            height="224"
            loading="eager"
          />
        </div>
      </div>
    </div>
  </section>
</template>
