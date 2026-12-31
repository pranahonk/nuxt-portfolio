<template>
  <div class="wysiwyg-editor">
    <div v-if="editor" class="border border-line rounded-lg overflow-hidden bg-surface">
      <div class="toolbar bg-surface-sunken border-b border-line p-2 flex flex-wrap gap-1">
        <button
          type="button"
          :class="{ 'bg-surface border-line-strong text-ink': editor.isActive('bold') }"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="editor.chain().focus().toggleBold().run()"
        >
          Bold
        </button>
        <button
          type="button"
          :class="{ 'bg-surface border-line-strong text-ink': editor.isActive('italic') }"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="editor.chain().focus().toggleItalic().run()"
        >
          Italic
        </button>
        <button
          type="button"
          :class="{ 'bg-surface border-line-strong text-ink': editor.isActive('strike') }"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="editor.chain().focus().toggleStrike().run()"
        >
          Strike
        </button>

        <div class="w-px bg-line mx-1 my-1"></div>

        <button
          type="button"
          :class="{ 'bg-surface border-line-strong text-ink': editor.isActive('heading', { level: 1 }) }"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="editor.chain().focus().toggleHeading({ level: 1 }).run()"
        >
          H1
        </button>
        <button
          type="button"
          :class="{ 'bg-surface border-line-strong text-ink': editor.isActive('heading', { level: 2 }) }"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="editor.chain().focus().toggleHeading({ level: 2 }).run()"
        >
          H2
        </button>
        <button
          type="button"
          :class="{ 'bg-surface border-line-strong text-ink': editor.isActive('heading', { level: 3 }) }"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="editor.chain().focus().toggleHeading({ level: 3 }).run()"
        >
          H3
        </button>

        <div class="w-px bg-line mx-1 my-1"></div>

        <button
          type="button"
          :class="{ 'bg-surface border-line-strong text-ink': editor.isActive('bulletList') }"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="editor.chain().focus().toggleBulletList().run()"
        >
          Bullets
        </button>
        <button
          type="button"
          :class="{ 'bg-surface border-line-strong text-ink': editor.isActive('orderedList') }"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="editor.chain().focus().toggleOrderedList().run()"
        >
          Numbered
        </button>

        <div class="w-px bg-line mx-1 my-1"></div>

        <button
          type="button"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="addLink"
        >
          Link
        </button>
        <button
          type="button"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="addImage"
        >
          Image
        </button>

        <div class="w-px bg-line mx-1 my-1"></div>

        <button
          type="button"
          :class="{ 'bg-surface border-line-strong text-ink': editor.isActive('codeBlock') }"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="editor.chain().focus().toggleCodeBlock().run()"
        >
          Code
        </button>
        <button
          type="button"
          :class="{ 'bg-surface border-line-strong text-ink': editor.isActive('blockquote') }"
          class="px-2.5 h-8 rounded-md text-xs font-medium border border-transparent text-ink-secondary hover:text-ink hover:bg-surface transition-colors duration-150 ease-out"
          @click="editor.chain().focus().toggleBlockquote().run()"
        >
          Quote
        </button>
      </div>

      <div
        ref="editorElement"
        class="prose prose-base dark:prose-invert max-w-none p-4 min-h-[384px] focus:outline-none"
      ></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Editor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'

interface Props {
  modelValue: string
}

interface Emits {
  (e: 'update:modelValue', value: string): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const editorElement = ref<HTMLElement>()
const editor = ref<Editor>()

onMounted(() => {
  editor.value = new Editor({
    element: editorElement.value,
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: false,
      }),
      Image.configure({
        HTMLAttributes: {
          class: 'max-w-full h-auto rounded-lg',
        },
      }),
    ],
    content: props.modelValue,
    onUpdate: ({ editor }) => {
      emit('update:modelValue', editor.getHTML())
    },
    editorProps: {
      attributes: {
        class: 'prose prose-base dark:prose-invert max-w-none focus:outline-none',
      },
    },
  })
})

onBeforeUnmount(() => {
  editor.value?.destroy()
})

watch(() => props.modelValue, (newValue) => {
  if (editor.value && editor.value.getHTML() !== newValue) {
    editor.value.commands.setContent(newValue)
  }
})

const addLink = () => {
  const url = window.prompt('Enter URL:')
  if (url && editor.value) {
    editor.value.chain().focus().setLink({ href: url }).run()
  }
}

const addImage = () => {
  const url = window.prompt('Enter image URL:')
  if (url && editor.value) {
    editor.value.chain().focus().setImage({ src: url }).run()
  }
}
</script>

<style scoped>
:deep(.ProseMirror) {
  outline: none !important;
}
:deep(.ProseMirror h1) {
  @apply text-2xl font-medium mb-4 text-ink;
}
:deep(.ProseMirror h2) {
  @apply text-xl font-medium mb-3 text-ink;
}
:deep(.ProseMirror h3) {
  @apply text-lg font-medium mb-2 text-ink;
}
:deep(.ProseMirror p) {
  @apply mb-3 text-ink-secondary;
}
:deep(.ProseMirror ul), :deep(.ProseMirror ol) {
  @apply mb-3 pl-6;
}
:deep(.ProseMirror blockquote) {
  @apply border-l-2 border-accent pl-4 text-ink-secondary mb-3;
}
:deep(.ProseMirror pre) {
  @apply bg-surface-sunken border border-line p-4 rounded-lg mb-3 overflow-x-auto;
}
:deep(.ProseMirror code) {
  @apply bg-surface-sunken px-1.5 py-0.5 rounded text-sm font-mono;
}
</style>
