<template>
  <div class="min-h-screen bg-canvas text-ink">
    <nav class="sticky top-0 z-30 bg-surface/85 backdrop-blur-xl border-b border-line">
      <div class="ds-container">
        <div class="flex flex-wrap justify-between items-center gap-3 py-3 sm:py-0 sm:h-16">
          <div class="flex items-center gap-3">
            <span class="type-eyebrow hidden sm:inline">CMS</span>
            <h1 class="text-base sm:text-lg font-semibold text-ink">Content Management</h1>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              :disabled="importing"
              class="ds-btn-secondary h-9 min-h-[36px] px-3 text-xs disabled:opacity-50"
              @click="importFromNotion"
            >
              {{ importing ? 'Importing...' : 'Import Notion' }}
            </button>
            <NuxtLink
              to="/cms/articles/new"
              class="ds-btn-primary h-9 min-h-[36px] px-3 text-xs"
            >
              New Article
            </NuxtLink>
            <button
              type="button"
              class="ds-btn-ghost h-9 min-h-[36px] px-2.5 text-xs"
              @click="handleLogout"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </nav>

    <!-- Main Content -->
    <div class="ds-container py-8 sm:py-10">
      <div class="mb-8">
        <p class="type-eyebrow mb-2">Library</p>
        <h2 class="type-h2 mb-1">Articles</h2>
        <p class="type-lead">Manage your blog articles</p>
      </div>

      <!-- Articles List -->
      <div v-if="pending" class="space-y-3">
        <div v-for="n in 4" :key="n" class="ds-card h-24 animate-pulse bg-surface-sunken/70" />
      </div>

      <div v-else-if="error" class="ds-card p-8 text-center text-danger border-danger/30 bg-danger/5">
        Error loading articles: {{ error }}
      </div>

      <div v-else class="ds-card overflow-hidden">
        <div v-if="!articles || articles.length === 0" class="p-10 text-center">
          <div class="type-body mb-4">No articles yet</div>
          <NuxtLink to="/cms/articles/new" class="ds-btn-primary">
            Create your first article
          </NuxtLink>
        </div>

        <div v-else class="divide-y divide-line">
          <div
            v-for="article in articles"
            :key="article.id"
            class="p-5 sm:p-6 hover:bg-surface-hover transition-colors"
          >
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2.5">
                  <h3 class="type-h3 truncate">
                    {{ article.title }}
                  </h3>
                  <span
                    :class="article.published ? 'bg-success/15 text-success border-success/30' : 'bg-surface-sunken text-ink-muted border-line'"
                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium border"
                  >
                    {{ article.published ? 'Published' : 'Draft' }}
                  </span>
                </div>
                <p class="mt-1 text-sm text-ink-secondary line-clamp-2">
                  {{ article.excerpt || 'No excerpt available' }}
                </p>
                <div class="mt-2 flex flex-wrap items-center type-meta gap-x-4 gap-y-1">
                  <span>Created: {{ formatDate(article.createdAt) }}</span>
                  <span>Updated: {{ formatDate(article.updatedAt) }}</span>
                  <span>/posts/{{ article.slug }}</span>
                </div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <NuxtLink
                  :to="`/cms/articles/${article.id}`"
                  class="ds-btn-secondary h-9 min-h-[36px] px-3 text-xs"
                >
                  Edit
                </NuxtLink>
                <button
                  type="button"
                  class="h-9 px-3 rounded-lg text-xs font-medium text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                  @click="deleteArticle(article)"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'cms-auth',
  layout: false
})

// Add robots meta tag
useHead({
  meta: [
    { name: 'robots', content: 'noindex, nofollow, noarchive, nosnippet' }
  ]
})

const { data: articles, pending, error, refresh } = await useFetch('/api/cms/articles')

const importing = ref(false)

const importFromNotion = async () => {
  if (!confirm('Import articles from Notion? Existing articles with the same slug will be skipped.')) {
    return
  }

  importing.value = true

  try {
    const result = await $fetch('/api/cms/import-notion', { method: 'POST' })

    let message = `Import completed!\n\nImported: ${result.imported}\nSkipped: ${result.skipped}`
    if (result.errors > 0) {
      message += `\nErrors: ${result.errors}`
    }

    alert(message)
    refresh()
  } catch (err: any) {
    alert(`Import failed: ${err.data?.message || err.message || 'Unknown error'}`)
  } finally {
    importing.value = false
  }
}

const handleLogout = async () => {
  try {
    await $fetch('/api/cms/auth/logout', { method: 'POST' })
    await navigateTo('/cms/login')
  } catch (err) {
    console.error('Logout failed:', err)
  }
}

const deleteArticle = async (article: any) => {
  if (!confirm(`Are you sure you want to delete "${article.title}"?`)) {
    return
  }

  try {
    await $fetch(`/api/cms/articles/${article.id}`, { method: 'DELETE' })
    refresh()
  } catch (err) {
    alert('Failed to delete article')
    console.error('Delete failed:', err)
  }
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}
</script>
