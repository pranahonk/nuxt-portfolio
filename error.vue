<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{
  error: NuxtError
}>()

const errorTitle = computed(() => {
  switch (props.error?.statusCode) {
    case 404: return 'Page Not Found'
    case 403: return 'Access Denied'
    case 500: return 'Server Error'
    default: return 'Something Went Wrong'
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
        <p class="type-eyebrow mb-3">Status {{ error?.statusCode || 500 }}</p>
        <h1 class="text-7xl sm:text-9xl font-bold tracking-tight font-mono ds-accent-gradient-text mb-4 leading-none">
          {{ error?.statusCode || 500 }}
        </h1>
        <h2 class="type-h1 mb-3">{{ errorTitle }}</h2>
        <p class="type-lead mb-8">{{ errorMessage }}</p>

        <div class="flex flex-col sm:flex-row gap-3 justify-center">
          <button type="button" class="ds-btn-primary" @click="handleError">
            Go Home
          </button>
          <button type="button" class="ds-btn-secondary" @click="goBack">
            ← Go Back
          </button>
        </div>
      </div>
    </main>

    <Footer />
    <MobileTabBar />
  </div>
</template>
