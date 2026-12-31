<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{
  error: NuxtError
}>()

const errorTitle = computed(() => {
  switch (props.error?.statusCode) {
    case 404: return 'Page not found'
    case 403: return 'Access denied'
    case 500: return 'Server error'
    default: return 'Something went wrong'
  }
})

const errorMessage = computed(() => {
  switch (props.error?.statusCode) {
    case 404: return "The page you're looking for doesn't exist or has been moved."
    case 403: return "You don't have permission to access this page."
    case 500: return 'An unexpected error occurred. Please try again later.'
    default: return props.error?.message || 'An unexpected error occurred.'
  }
})

const handleError = () => {
  clearError({ redirect: '/' })
}

const goBack = () => {
  if (import.meta.client && window.history.length > 1) {
    window.history.back()
  } else {
    clearError({ redirect: '/' })
  }
}

useHead({
  title: `${props.error?.statusCode || 'Error'} — ${errorTitle.value}`,
})
</script>

<template>
  <div class="flex flex-col min-h-screen bg-canvas text-ink">
    <Header />

    <main class="flex-1 flex items-center justify-center px-4 pb-24 sm:pb-0">
      <div class="max-w-lg w-full text-center py-12 ds-reveal">
        <p class="type-meta mb-2">Status {{ error?.statusCode || 500 }}</p>
        <h1 class="text-6xl sm:text-8xl font-medium tracking-tight font-mono text-ink mb-4 leading-none tabular-nums">
          {{ error?.statusCode || 500 }}
        </h1>
        <h2 class="type-h1 mb-3">{{ errorTitle }}</h2>
        <p class="type-lead mb-8">{{ errorMessage }}</p>

        <div class="flex flex-col sm:flex-row gap-3 justify-center">
          <button type="button" class="ds-btn-primary" @click="handleError">
            Go home
          </button>
          <button type="button" class="ds-btn-secondary" @click="goBack">
            Go back
          </button>
        </div>
      </div>
    </main>

    <Footer />
    <MobileTabBar />
  </div>
</template>
