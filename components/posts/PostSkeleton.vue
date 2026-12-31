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
    class="rounded-xl border border-line bg-surface overflow-hidden grid md:grid-cols-12"
    aria-hidden="true"
  >
    <div class="md:col-span-7 aspect-[16/10] md:min-h-[320px] bg-surface-sunken" />
    <div class="md:col-span-5 p-6 flex flex-col justify-between gap-6">
      <div class="space-y-4">
        <div class="flex gap-2">
          <div class="h-5 w-20 rounded bg-surface-sunken" />
          <div class="h-5 w-16 rounded bg-surface-sunken" />
        </div>
        <div class="space-y-2">
          <div class="h-6 w-11/12 rounded bg-surface-sunken" />
          <div class="h-6 w-3/4 rounded bg-surface-sunken" />
        </div>
        <div class="space-y-2 pt-1">
          <div class="h-4 w-full rounded bg-surface-sunken" />
          <div class="h-4 w-5/6 rounded bg-surface-sunken" />
          <div class="h-4 w-2/3 rounded bg-surface-sunken" />
        </div>
      </div>
      <div class="pt-4 border-t border-line flex items-center justify-between">
        <div class="h-4 w-24 rounded bg-surface-sunken" />
        <div class="flex gap-2">
          <div class="h-8 w-8 rounded-lg bg-surface-sunken" />
          <div class="h-8 w-8 rounded-lg bg-surface-sunken" />
        </div>
      </div>
    </div>
  </div>

  <!-- List skeleton -->
  <div
    v-else-if="variant === 'list'"
    class="rounded-xl border border-line bg-surface px-5 py-4 flex items-center gap-4"
    aria-hidden="true"
  >
    <div class="hidden sm:block w-16 h-12 rounded-lg shrink-0 bg-surface-sunken" />
    <div class="flex-1 space-y-2">
      <div class="h-3 w-36 rounded bg-surface-sunken" />
      <div class="h-5 w-3/4 rounded bg-surface-sunken" />
      <div class="h-3 w-1/2 rounded bg-surface-sunken" />
    </div>
    <div class="h-8 w-8 rounded-lg shrink-0 bg-surface-sunken" />
  </div>

  <!-- Grid skeleton -->
  <div
    v-else
    class="rounded-xl border border-line bg-surface overflow-hidden flex flex-col"
    aria-hidden="true"
  >
    <div class="aspect-[16/9] bg-surface-sunken" />
    <div class="p-5 flex-1 flex flex-col gap-3">
      <div class="flex justify-between">
        <div class="h-3 w-20 rounded bg-surface-sunken" />
        <div class="h-3 w-12 rounded bg-surface-sunken" />
      </div>
      <div class="space-y-2">
        <div class="h-5 w-11/12 rounded bg-surface-sunken" />
        <div class="h-5 w-2/3 rounded bg-surface-sunken" />
      </div>
      <div class="space-y-1.5">
        <div class="h-3.5 w-full rounded bg-surface-sunken" />
        <div class="h-3.5 w-4/5 rounded bg-surface-sunken" />
      </div>
      <div class="mt-auto pt-3 border-t border-line flex items-center justify-between">
        <div class="flex gap-1.5">
          <div class="h-5 w-14 rounded bg-surface-sunken" />
          <div class="h-5 w-12 rounded bg-surface-sunken" />
        </div>
        <div class="flex gap-1">
          <div class="h-7 w-7 rounded-md bg-surface-sunken" />
          <div class="h-7 w-7 rounded-md bg-surface-sunken" />
        </div>
      </div>
    </div>
  </div>
</template>
