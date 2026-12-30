<script setup lang="ts">
import avatar from '~/assets/image/avatar-transparent.png'

const config = useRuntimeConfig()
</script>

<template>
  <section class="pt-5 pb-8 sm:pt-16 sm:pb-16">
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-12 items-center">
      <!-- Copy Column -->
      <div class="lg:col-span-7 order-2 lg:order-1 text-center lg:text-left">
        <div class="ds-reveal inline-flex mb-3 sm:mb-5" style="--stagger: 0ms">
          <span class="ds-eyebrow-pill">
            <span class="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
            Software Engineer · Indonesia
          </span>
        </div>

        <h1 class="ds-reveal type-display mb-2.5 sm:mb-4" style="--stagger: 50ms">
          Hey, I’m
          <span class="ds-accent-gradient-text">{{ config.public.devName || 'Prana Wijaya' }}</span>
        </h1>

        <p class="ds-reveal type-h2 text-ink-secondary font-medium mb-2.5 sm:mb-4" style="--stagger: 100ms">
          {{ (config.public.devRole || 'Full-Stack Developer').trim() }}
        </p>

        <p class="ds-reveal type-lead max-w-xl mx-auto lg:mx-0 mb-4 sm:mb-7" style="--stagger: 145ms">
          {{ config.public.devDescription || 'Building thoughtful web, mobile, and automation products with modern engineering craft.' }}
        </p>

        <!-- Rolling proof stats -->
        <div class="ds-reveal flex flex-wrap items-center justify-center lg:justify-start gap-x-5 sm:gap-x-6 gap-y-1.5 mb-5 sm:mb-7 type-meta" style="--stagger: 170ms">
          <span class="inline-flex items-baseline gap-1 text-ink">
            <strong class="text-base font-bold font-mono"><PostsRollingNumber :value="6" suffix="+" :roll-on-mount="true" /></strong>
            <span class="text-ink-muted">yrs shipping</span>
          </span>
          <span aria-hidden="true" class="text-line-strong">·</span>
          <span class="inline-flex items-baseline gap-1 text-ink">
            <strong class="text-base font-bold font-mono"><PostsRollingNumber :value="24" :roll-on-mount="true" /></strong>
            <span class="text-ink-muted">projects built</span>
          </span>
          <span aria-hidden="true" class="text-line-strong hidden sm:inline">·</span>
          <span class="text-ink-muted hidden sm:inline">Web, Mobile &amp; AI</span>
        </div>

        <!-- Primary Thumb-Friendly CTAs (side-by-side on mobile to keep social row comfortably above bottom nav) -->
        <div class="ds-reveal grid grid-cols-2 sm:flex sm:flex-row items-center justify-center lg:justify-start gap-2.5 sm:gap-3 mb-4 sm:mb-7" style="--stagger: 200ms">
          <NuxtLink to="/projects" class="ds-btn-primary group px-3 sm:px-5 text-xs sm:text-sm whitespace-nowrap">
            Explore projects
            <svg class="w-4 h-4 ds-arrow-nudge shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M7 17L17 7" />
              <path d="M7 7h10v10" />
            </svg>
          </NuxtLink>

          <NuxtLink to="/posts" class="ds-btn-secondary px-3 sm:px-5 text-xs sm:text-sm whitespace-nowrap">
            Read dispatches
          </NuxtLink>
        </div>

        <div class="ds-reveal flex justify-center lg:justify-start" style="--stagger: 240ms">
          <Social />
        </div>
      </div>

      <!-- Avatar Column (GSAP ScrollTrigger parallax target) -->
      <div
        data-gsap="hero-media"
        class="lg:col-span-5 order-1 lg:order-2 flex justify-center lg:justify-end ds-reveal will-change-transform"
        style="--stagger: 80ms"
      >
        <div class="relative group hero-float">
          <div
            class="absolute -inset-3 rounded-full bg-gradient-to-tr from-indigo-500/20 via-violet-500/15 to-sky-400/20 blur-xl opacity-80 group-hover:opacity-100 transition-opacity duration-500"
            aria-hidden="true"
          />
          <div class="relative rounded-full p-1.5 bg-surface border border-line shadow-card">
            <img
              class="rounded-full h-28 w-28 sm:h-48 sm:w-48 lg:h-60 lg:w-60 object-cover transition-transform duration-500 ease-spring group-hover:scale-[1.03]"
              :src="avatar"
              :alt="config.public.devName || 'Prana Wijaya'"
              width="240"
              height="240"
              loading="eager"
            />
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero-float {
  animation: hero-bob 6s ease-in-out infinite;
}
@keyframes hero-bob {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-8px); }
}
@media (prefers-reduced-motion: reduce) {
  .hero-float { animation: none; }
}
</style>
