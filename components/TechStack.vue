<template>
  <section aria-label="Core stack" class="py-8 border-y border-line">
    <div class="flex flex-col md:flex-row items-center justify-between gap-6">
      <div class="text-center md:text-left shrink-0">
        <p class="type-h3 mb-1">Core stack</p>
        <p class="text-sm text-ink-muted">Languages and frameworks in daily use</p>
      </div>

      <div class="flex flex-wrap justify-center md:justify-end items-center gap-2">
        <span class="stack-tile" title="JavaScript"><IconJavascript class="h-[18px] w-[18px]" /></span>
        <span class="stack-tile" title="Vue.js"><IconVuejs class="h-[18px] w-[18px]" /></span>
        <span class="stack-tile" title="Nuxt"><IconNuxt class="h-[18px] w-[18px]" /></span>
        <span class="stack-tile" title="React"><IconReact class="h-[18px] w-[18px]" /></span>
        <span class="stack-tile" title="Angular"><IconAngular class="h-[18px] w-[18px]" /></span>
        <span class="stack-tile" title="Tailwind CSS"><IconTailwind class="h-[18px] w-[18px]" /></span>
        <span class="stack-tile" title="SCSS"><IconScss class="h-[18px] w-[18px]" /></span>
        <span class="stack-tile" title="Node.js"><IconNode class="h-[18px] w-[18px]" /></span>
        <span class="stack-tile" title="Python"><IconPython class="h-[18px] w-[18px]" /></span>
        <span class="stack-tile" title="PHP"><IconPhp class="h-[18px] w-[18px]" /></span>
        <span class="stack-tile" title="Java"><IconJava class="h-[18px] w-[18px]" /></span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stack-tile {
  @apply h-10 w-10 rounded-lg inline-flex items-center justify-center border border-line bg-surface text-ink-secondary;
  transition:
    border-color 150ms cubic-bezier(0.22, 1, 0.36, 1),
    background-color 150ms cubic-bezier(0.22, 1, 0.36, 1),
    color 150ms cubic-bezier(0.22, 1, 0.36, 1);
}
.stack-tile:hover {
  border-color: rgb(var(--color-line-strong));
  background-color: rgb(var(--color-surface-sunken));
  color: rgb(var(--color-ink));
}
@media (prefers-reduced-motion: reduce) {
  .stack-tile { transition: none; }
}
</style>
