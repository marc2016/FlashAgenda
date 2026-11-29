import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
// Bangers is bundled and served from this site, so no font request goes to a third party
import '@fontsource/bangers/latin.css'
import '@fontsource/bangers/latin-ext.css'
import './custom.css'
import LegalInclude from './components/LegalInclude.vue'
import LegalLinks from './components/LegalLinks.vue'

export default {
  extends: DefaultTheme,
  // Imprint and privacy policy must be reachable from every page; doc pages have no footer
  Layout: () => h(DefaultTheme.Layout, null, { 'doc-after': () => h(LegalLinks) }),
  enhanceApp({ app }) {
    app.component('LegalInclude', LegalInclude)
  }
} satisfies Theme
