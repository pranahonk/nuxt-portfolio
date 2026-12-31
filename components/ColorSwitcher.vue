<script setup lang="ts">
import IconSun from '~/components/Icon/Sun.vue'
import IconMoon from '~/components/Icon/Moon.vue'

const colorMode = useColorMode()

const switchTheme = () => {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
}
</script>

<template>
  <button
    type="button"
    aria-label="Toggle color mode"
    class="h-9 w-9 sm:h-10 sm:w-10 rounded-lg inline-flex items-center justify-center border border-line bg-surface text-ink-secondary hover:text-ink hover:border-line-strong hover:bg-surface-sunken active:scale-[0.97] transition-[color,background-color,border-color,transform] duration-150 ease-out cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    @click="switchTheme"
  >
    <IconSun class="h-4 w-4 block dark:hidden" aria-hidden="true" />
    <IconMoon class="h-4 w-4 hidden dark:block" aria-hidden="true" />
  </button>
</template>
