<template>
  <div class="min-h-screen flex items-center justify-center bg-canvas text-ink py-12 px-4 sm:px-6 lg:px-8">
    <div class="ds-card ds-reveal max-w-md w-full p-6 sm:p-8 space-y-6">
      <div class="text-center">
        <p class="type-eyebrow mb-2">Admin</p>
        <h1 class="type-h2">CMS Login</h1>
        <p class="type-meta mt-2">
          Access your content management system
        </p>
      </div>
      <form class="space-y-4" @submit.prevent="handleLogin">
        <div>
          <label for="password" class="sr-only">Password</label>
          <input
            id="password"
            v-model="password"
            name="password"
            type="password"
            autocomplete="current-password"
            required
            class="w-full h-11 px-3.5 rounded-xl border border-line-strong bg-surface-sunken/70 text-ink placeholder-ink-muted text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all"
            placeholder="Enter CMS password"
          >
        </div>

        <div v-if="error" class="rounded-xl border border-danger/30 bg-danger/10 text-danger px-3 py-2 text-xs font-mono text-center">
          {{ error }}
        </div>

        <button
          type="submit"
          :disabled="loading"
          class="ds-btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {{ loading ? 'Logging in...' : 'Sign in' }}
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: false,
  middleware: []
})

const password = ref('')
const loading = ref(false)
const error = ref('')

const handleLogin = async () => {
  if (!password.value) {
    error.value = 'Password is required'
    return
  }

  loading.value = true
  error.value = ''

  try {
    const response = await $fetch('/api/cms/auth/login', {
      method: 'POST',
      body: {
        password: password.value
      }
    })

    if (response.success) {
      await navigateTo('/cms')
    }
  } catch (err: any) {
    error.value = err.data?.message || 'Login failed'
  } finally {
    loading.value = false
  }
}

// Add robots meta tag to prevent indexing
useHead({
  meta: [
    { name: 'robots', content: 'noindex, nofollow, noarchive, nosnippet' }
  ]
})
</script>
