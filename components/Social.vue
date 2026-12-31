<script setup lang="ts">
const config = useRuntimeConfig()
</script>

<template>
  <div class="inline-flex items-center gap-1">
    <a
      v-if="config.public.devGithubLink"
      aria-label="GitHub"
      target="_blank"
      rel="noopener noreferrer"
      class="h-10 w-10 rounded-lg inline-flex items-center justify-center border border-transparent text-ink-secondary hover:text-ink hover:bg-surface-sunken hover:border-line active:scale-[0.97] transition-[color,background-color,border-color,transform] duration-150 ease-out"
      :href="config.public.devGithubLink"
    >
      <IconGithub class="h-[18px] w-[18px]" />
    </a>

    <a
      v-if="config.public.devTwitterLink"
      aria-label="Twitter"
      target="_blank"
      rel="noopener noreferrer"
      class="h-10 w-10 rounded-lg inline-flex items-center justify-center border border-transparent text-ink-secondary hover:text-ink hover:bg-surface-sunken hover:border-line active:scale-[0.97] transition-[color,background-color,border-color,transform] duration-150 ease-out"
      :href="config.public.devTwitterLink"
    >
      <IconTwitter class="h-[18px] w-[18px]" />
    </a>

    <a
      v-if="config.public.devLinkedinLink"
      aria-label="LinkedIn"
      target="_blank"
      rel="noopener noreferrer"
      class="h-10 w-10 rounded-lg inline-flex items-center justify-center border border-transparent text-ink-secondary hover:text-ink hover:bg-surface-sunken hover:border-line active:scale-[0.97] transition-[color,background-color,border-color,transform] duration-150 ease-out"
      :href="config.public.devLinkedinLink"
    >
      <IconLinkedin class="h-[18px] w-[18px]" />
    </a>
  </div>
</template>
