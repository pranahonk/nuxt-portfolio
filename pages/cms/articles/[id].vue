<template>
  <div class="min-h-screen bg-canvas text-ink">
    <nav class="sticky top-0 z-30 bg-canvas/95 backdrop-blur-sm border-b border-line">
      <div class="ds-container">
        <div class="flex flex-wrap justify-between items-center gap-3 py-3 sm:py-0 sm:h-16">
          <div class="flex items-center gap-4">
            <NuxtLink
              to="/cms"
              class="ds-btn-ghost h-9 min-h-[36px] px-2 text-xs"
            >
              Back to articles
            </NuxtLink>
            <h1 class="text-base font-medium text-ink">
              {{ isEditing ? 'Edit article' : 'New article' }}
            </h1>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              :disabled="saving"
              class="ds-btn-secondary h-9 min-h-[36px] px-4 text-xs disabled:opacity-50"
              @click="saveAsDraft"
            >
              {{ saving ? 'Saving...' : 'Save draft' }}
            </button>
            <button
              type="button"
              :disabled="saving || !canPublish"
              class="ds-btn-primary h-9 min-h-[36px] px-4 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
              @click="publishArticle"
            >
              {{ saving ? 'Publishing...' : (article.published ? 'Update' : 'Publish') }}
            </button>
          </div>
        </div>
      </div>
    </nav>

    <div class="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      <!-- Article Metadata -->
      <div class="ds-card p-6">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label for="title" class="block text-xs font-mono text-ink-muted mb-2">
              Title *
            </label>
            <input
              id="title"
              v-model="article.title"
              type="text"
              required
              class="w-full h-10 px-3 rounded-lg border border-line bg-surface-sunken text-ink placeholder-ink-muted text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-[border-color] duration-150 ease-out"
              placeholder="Article title"
            >
          </div>
          <div>
            <label for="slug" class="block text-xs font-mono text-ink-muted mb-2">
              Slug *
            </label>
            <input
              id="slug"
              v-model="article.slug"
              type="text"
              required
              class="w-full h-10 px-3 rounded-lg border border-line bg-surface-sunken text-ink placeholder-ink-muted text-sm font-mono focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-[border-color] duration-150 ease-out"
              placeholder="article-slug"
            >
          </div>
          <div class="md:col-span-2">
            <label for="excerpt" class="block text-xs font-mono text-ink-muted mb-2">
              Excerpt
            </label>
            <textarea
              id="excerpt"
              v-model="article.excerpt"
              rows="3"
              class="w-full px-3 py-2 rounded-lg border border-line bg-surface-sunken text-ink placeholder-ink-muted text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-[border-color] duration-150 ease-out"
              placeholder="Brief summary"
            ></textarea>
          </div>
          <div>
            <label for="featuredImage" class="block text-xs font-mono text-ink-muted mb-2">
              Featured image URL
            </label>
            <input
              id="featuredImage"
              v-model="article.featuredImage"
              type="url"
              class="w-full h-10 px-3 rounded-lg border border-line bg-surface-sunken text-ink placeholder-ink-muted text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-[border-color] duration-150 ease-out"
              placeholder="https://example.com/image.jpg"
            >
          </div>
          <div>
            <label for="tags" class="block text-xs font-mono text-ink-muted mb-2">
              Tags (comma-separated)
            </label>
            <input
              id="tags"
              v-model="tagsInput"
              type="text"
              class="w-full h-10 px-3 rounded-lg border border-line bg-surface-sunken text-ink placeholder-ink-muted text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-[border-color] duration-150 ease-out"
              placeholder="javascript, vue, nuxt"
            >
          </div>
        </div>
      </div>

      <!-- Article Content -->
      <div class="ds-card p-6">
        <label class="block text-xs font-mono text-ink-muted mb-4">
          Content *
        </label>
        <WysiwygEditor v-model="article.content" />
      </div>

      <!-- Article Preview -->
      <div v-if="article.content" class="ds-card p-6">
        <h3 class="type-h3 mb-4">Preview</h3>
        <div
          class="prose prose-base dark:prose-invert max-w-none prose-a:text-accent"
          v-html="article.content"
        ></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'cms-auth',
  layout: false
})

useHead({
  meta: [
    { name: 'robots', content: 'noindex, nofollow, noarchive, nosnippet' }
  ]
})

const route = useRoute()
const isEditing = computed(() => route.params.id !== 'new')

const article = ref({
  title: '',
  slug: '',
  content: '',
  excerpt: '',
  featuredImage: '',
  tags: [] as string[],
  published: false
})

const tagsInput = ref('')
const saving = ref(false)

if (isEditing.value) {
  try {
    const { data } = await $fetch(`/api/cms/articles/${route.params.id}`)
    article.value = { ...data }
    tagsInput.value = data.tags?.join(', ') || ''
  } catch (error) {
    console.error('Failed to load article:', error)
    await navigateTo('/cms')
  }
}

watch(() => article.value.title, (newTitle) => {
  if (!isEditing.value && newTitle && !article.value.slug) {
    article.value.slug = generateSlug(newTitle)
  }
})

watch(tagsInput, (newTags) => {
  article.value.tags = newTags
    .split(',')
    .map(tag => tag.trim())
    .filter(tag => tag.length > 0)
})

const canPublish = computed(() => {
  return article.value.title.trim() && article.value.slug.trim() && article.value.content.trim()
})

const saveAsDraft = async () => {
  await saveArticle(false)
}

const publishArticle = async () => {
  await saveArticle(true)
}

const saveArticle = async (publish: boolean) => {
  if (!canPublish.value) {
    alert('Please fill in all required fields (title, slug, and content)')
    return
  }

  saving.value = true

  try {
    const articleData = {
      ...article.value,
      published: publish
    }

    let savedArticle
    if (isEditing.value) {
      savedArticle = await $fetch(`/api/cms/articles/${route.params.id}`, {
        method: 'PUT',
        body: articleData
      })
    } else {
      savedArticle = await $fetch('/api/cms/articles', {
        method: 'POST',
        body: articleData
      })
    }

    article.value = savedArticle

    if (!isEditing.value) {
      await navigateTo(`/cms/articles/${savedArticle.id}`)
    }

    alert(publish ? 'Article published.' : 'Draft saved.')
  } catch (error: any) {
    console.error('Save failed:', error)
    alert(error.data?.message || 'Failed to save article')
  } finally {
    saving.value = false
  }
}

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
    .replace(/^-|-$/g, '')
}
</script>
