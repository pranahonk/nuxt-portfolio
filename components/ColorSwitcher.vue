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
    class="h-10 w-10 sm:h-11 sm:w-11 rounded-full inline-flex items-center justify-center border border-line bg-surface text-ink-secondary hover:text-ink hover:border-line-strong hover:bg-surface-sunken active:scale-95 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    @click="switchTheme"
  >
    <IconSun class="h-[18px] w-[18px] block dark:hidden transition-transform duration-300" aria-hidden="true" />
    <IconMoon class="h-[18px] w-[18px] hidden dark:block transition-transform duration-300" aria-hidden="true" />
  </button>
</template>
