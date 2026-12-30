<script setup lang="ts">
const config = useRuntimeConfig()
</script>

<template>
  <div class="inline-flex items-center gap-1.5">
    <a
      v-if="config.public.devGithubLink"
      aria-label="GitHub"
      target="_blank"
      rel="noopener noreferrer"
      class="h-11 w-11 rounded-xl inline-flex items-center justify-center border border-transparent text-ink-secondary hover:text-ink hover:bg-surface-sunken hover:border-line active:scale-95 transition-all duration-200"
      :href="config.public.devGithubLink"
    >
      <IconGithub class="h-5 w-5" />
    </a>

    <a
      v-if="config.public.devTwitterLink"
      aria-label="Twitter"
      target="_blank"
      rel="noopener noreferrer"
      class="h-11 w-11 rounded-xl inline-flex items-center justify-center border border-transparent text-ink-secondary hover:text-ink hover:bg-surface-sunken hover:border-line active:scale-95 transition-all duration-200"
      :href="config.public.devTwitterLink"
    >
      <IconTwitter class="h-5 w-5" />
    </a>

    <a
      v-if="config.public.devLinkedinLink"
      aria-label="LinkedIn"
      target="_blank"
      rel="noopener noreferrer"
      class="h-11 w-11 rounded-xl inline-flex items-center justify-center border border-transparent text-ink-secondary hover:text-ink hover:bg-surface-sunken hover:border-line active:scale-95 transition-all duration-200"
      :href="config.public.devLinkedinLink"
    >
      <IconLinkedin class="h-5 w-5" />
    </a>
  </div>
</template>
