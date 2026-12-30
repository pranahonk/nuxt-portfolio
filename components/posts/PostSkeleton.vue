<script setup lang="ts">
withDefaults(defineProps<{
  variant?: 'featured' | 'grid' | 'list'
}>(), {
  variant: 'grid',
})
</script>

<template>
  <!-- Featured skeleton -->
  <div
    v-if="variant === 'featured'"
    class="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900/70 overflow-hidden grid md:grid-cols-12"
    aria-hidden="true"
  >
    <div class="md:col-span-7 aspect-[16/10] md:min-h-[340px] shimmer-block" />
    <div class="md:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
      <div class="space-y-4">
        <div class="flex gap-2">
          <div class="h-5 w-24 rounded-md shimmer-block" />
          <div class="h-5 w-20 rounded-md shimmer-block" />
        </div>
        <div class="space-y-2.5">
          <div class="h-7 w-11/12 rounded-lg shimmer-block" />
          <div class="h-7 w-3/4 rounded-lg shimmer-block" />
        </div>
        <div class="space-y-2 pt-1">
          <div class="h-4 w-full rounded shimmer-block" />
          <div class="h-4 w-5/6 rounded shimmer-block" />
          <div class="h-4 w-2/3 rounded shimmer-block" />
        </div>
      </div>
      <div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <div class="h-5 w-28 rounded shimmer-block" />
        <div class="flex gap-2">
          <div class="h-8 w-8 rounded-lg shimmer-block" />
          <div class="h-8 w-8 rounded-lg shimmer-block" />
        </div>
      </div>
    </div>
  </div>

  <!-- List skeleton -->
  <div
    v-else-if="variant === 'list'"
    class="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900/70 px-5 py-4 flex items-center gap-4"
    aria-hidden="true"
  >
    <div class="hidden sm:block w-16 h-12 rounded-xl shrink-0 shimmer-block" />
    <div class="flex-1 space-y-2">
      <div class="h-3.5 w-36 rounded shimmer-block" />
      <div class="h-5 w-3/4 rounded shimmer-block" />
      <div class="h-3.5 w-1/2 rounded shimmer-block" />
    </div>
    <div class="h-8 w-8 rounded-lg shrink-0 shimmer-block" />
  </div>

  <!-- Grid skeleton -->
  <div
    v-else
    class="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900/70 overflow-hidden flex flex-col"
    aria-hidden="true"
  >
    <div class="aspect-[16/9] shimmer-block" />
    <div class="p-5 flex-1 flex flex-col gap-3">
      <div class="flex justify-between">
        <div class="h-3.5 w-20 rounded shimmer-block" />
        <div class="h-3.5 w-12 rounded shimmer-block" />
      </div>
      <div class="space-y-2">
        <div class="h-5 w-11/12 rounded shimmer-block" />
        <div class="h-5 w-2/3 rounded shimmer-block" />
      </div>
      <div class="space-y-1.5">
        <div class="h-3.5 w-full rounded shimmer-block" />
        <div class="h-3.5 w-4/5 rounded shimmer-block" />
      </div>
      <div class="mt-auto pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <div class="flex gap-1.5">
          <div class="h-5 w-16 rounded-md shimmer-block" />
          <div class="h-5 w-12 rounded-md shimmer-block" />
        </div>
        <div class="flex gap-1">
          <div class="h-7 w-7 rounded-lg shimmer-block" />
          <div class="h-7 w-7 rounded-lg shimmer-block" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.shimmer-block {
  background: linear-gradient(
    90deg,
    rgb(226 232 240 / 0.75) 25%,
    rgb(241 245 249 / 0.95) 50%,
    rgb(226 232 240 / 0.75) 75%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite linear;
}

.dark .shimmer-block {
  background: linear-gradient(
    90deg,
    rgb(30 41 59 / 0.85) 25%,
    rgb(51 65 85 / 0.65) 50%,
    rgb(30 41 59 / 0.85) 75%
  );
  background-size: 200% 100%;
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

@media (prefers-reduced-motion: reduce) {
  .shimmer-block {
    animation: none;
  }
}
</style>
