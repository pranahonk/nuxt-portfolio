<template>
  <section data-gsap="stack-section" aria-label="Core technology stack" class="py-8 sm:py-10 border-y border-line/70">
    <div class="flex flex-col md:flex-row items-center justify-between gap-6">
      <div class="text-center md:text-left shrink-0">
        <p class="type-eyebrow mb-1">Core Stack</p>
        <p class="text-sm text-ink-muted">Tools I ship production software with</p>
      </div>

      <div class="flex flex-wrap justify-center md:justify-end items-center gap-2 sm:gap-2.5 text-2xl sm:text-[1.75rem]">
        <span data-gsap="stack-tile" class="stack-tile" title="JavaScript"><IconJavascript class="h-6 w-6" /></span>
        <span data-gsap="stack-tile" class="stack-tile" title="Vue.js"><IconVuejs class="h-6 w-6" /></span>
        <span data-gsap="stack-tile" class="stack-tile" title="Nuxt"><IconNuxt class="h-6 w-6" /></span>
        <span data-gsap="stack-tile" class="stack-tile" title="React"><IconReact class="h-6 w-6" /></span>
        <span data-gsap="stack-tile" class="stack-tile" title="Angular"><IconAngular class="h-6 w-6" /></span>
        <span data-gsap="stack-tile" class="stack-tile" title="Tailwind CSS"><IconTailwind class="h-6 w-6" /></span>
        <span data-gsap="stack-tile" class="stack-tile" title="SCSS"><IconScss class="h-6 w-6" /></span>
        <span data-gsap="stack-tile" class="stack-tile" title="Node.js"><IconNode class="h-6 w-6" /></span>
        <span data-gsap="stack-tile" class="stack-tile" title="Python"><IconPython class="h-6 w-6" /></span>
        <span data-gsap="stack-tile" class="stack-tile" title="PHP"><IconPhp class="h-6 w-6" /></span>
        <span data-gsap="stack-tile" class="stack-tile" title="Java"><IconJava class="h-6 w-6" /></span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stack-tile {
  @apply h-11 w-11 rounded-xl inline-flex items-center justify-center border border-line/80 bg-surface/80 transition-all duration-200;
  transition-timing-function: cubic-bezier(0.34, 1.36, 0.64, 1);
}
.stack-tile:hover {
  transform: translateY(-3px) scale(1.08);
  border-color: rgb(var(--color-accent) / 0.5);
  background-color: rgb(var(--color-surface));
}
@media (prefers-reduced-motion: reduce) {
  .stack-tile { transition: none; }
  .stack-tile:hover { transform: none; }
}
</style>
