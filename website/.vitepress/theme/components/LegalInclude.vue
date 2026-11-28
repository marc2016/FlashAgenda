<script setup lang="ts">
/**
 * Shows an HTML snippet the operator of this website provides at runtime.
 * The snippet is not part of the repository: in production it is mounted into the
 * container at /usr/share/nginx/html/site-legal/ (see "Hosting the website" in the README),
 * so personal data such as a postal address never ends up in Git or in the published image.
 */
import { onMounted, ref } from 'vue'

const props = defineProps<{ name: string }>()

const state = ref<'loading' | 'loaded' | 'missing'>('loading')
const html = ref('')

onMounted(async () => {
  try {
    const res = await fetch(`/site-legal/${props.name}.html`, { cache: 'no-store' })
    const text = res.ok ? await res.text() : ''
    // A full HTML document means the server answered with a fallback page, not with the snippet
    if (!text.trim() || /^\s*<!doctype html/i.test(text)) {
      state.value = 'missing'
      return
    }
    html.value = text
    state.value = 'loaded'
  } catch {
    state.value = 'missing'
  }
})
</script>

<template>
  <div v-if="state === 'loaded'" class="fa-legal-include" v-html="html" />
  <p v-else-if="state === 'loading'" class="fa-legal-include">Loading…</p>
  <div v-else class="fa-legal-include">
    <slot name="missing" />
  </div>
</template>
