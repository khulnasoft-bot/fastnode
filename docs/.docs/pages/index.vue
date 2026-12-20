<script setup lang="ts">
import { createError } from 'undocs/src/app/composables/createError'
import { queryPage } from 'undocs/src/app/composables/useContent'
import { useAsyncData } from 'undocs/src/app/composables/useAsyncData'
import { usePageSEO } from 'undocs/src/app/composables/usePageSEO'
import MarkdownRenderer from 'undocs/src/app/content/MarkdownRenderer'
import { definePageMeta } from '../utils/definePageMeta'

// `landing` is a `.docs/layouts/landing.vue` pass-through that only loads the
// theme stylesheet — the landing has no sidebar, so it can't reuse `docs`.
definePageMeta({
  layout: 'landing',
})

// Overrides the built-in landing: `docs/index.md` already ships its own hero.
const { data: page } = await useAsyncData('index', () => queryPage('/'))
if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
}

const seo = (page.value.meta?.seo || {}) as { title?: string, description?: string }

usePageSEO({
  title: seo.title || page.value.title,
  description: seo.description || page.value.description,
})

// The landing reveals on scroll, which server-renders as inline `opacity: 0` /
// `width: 0%` that only motion-v can clear — without JS everything below the
// hero would stay invisible. This has to reach the template as a STRING: Vue's
// compiler rejects a `<style>` tag written in a template, `<noscript>` included.
const noscriptCss = `<style>
  .landing .reveal { opacity: 1 !important; transform: none !important; }
  .landing .reveal-bar { width: 100% !important; }
</style>`
</script>

<template>
  <div v-if="page" class="landing">
    <MarkdownRenderer :value="page" />
    <!-- eslint-disable-next-line vue/no-v-html -->
    <noscript v-html="noscriptCss" />
  </div>
</template>


