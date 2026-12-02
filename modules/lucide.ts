import { addComponent, defineNuxtModule } from '@nuxt/kit'
import { kebabCase } from 'scule'
import * as icons from '@lucide/vue'

// Auto-imports every Lucide icon as <LucideName /> (e.g. <LucideArrowRight :size="16" />), tree-shaken like a
// normal import. Same behaviour and names as the official `nuxt-lucide-icons` module, which needs Nuxt >= 4.1:
// after a Nuxt 4 upgrade, delete this file and add `nuxt-lucide-icons` to `modules` instead.
// Icon names: https://lucide.dev/icons (brand icons such as GitHub and LinkedIn are not in Lucide v1).
export default defineNuxtModule({
  meta: { name: 'lucide', configKey: 'lucide' },
  defaults: { namePrefix: 'Lucide' },
  setup(options) {
    // @lucide/vue exports each icon three times (ArrowRight, ArrowRightIcon, LucideArrowRight): register one.
    // Some aliases still share a kebab-case name (Grid2x2 / Grid2X2); priority keeps Nuxt from warning on them.
    const priorities = new Map<string, number>()
    for (const icon of Object.keys(icons)) {
      if (icon === 'default' || icon.startsWith('Lucide') || icon.endsWith('Icon')) continue
      const key = kebabCase(icon)
      const priority = (priorities.get(key) ?? -1) + 1
      priorities.set(key, priority)
      addComponent({ name: options.namePrefix + icon, export: icon, filePath: '@lucide/vue', priority })
    }
  },
})
