import { createResolver, defineNuxtModule } from '@nuxt/kit'

// Serves pdf.js's WebAssembly decoders (JBIG2, JPEG 2000, colour profiles) at /pdfjs/wasm/, the folder
// composables/usePdf.ts gives pdf.js as `wasmUrl`. Most scanned books are JBIG2 images, and pdf.js draws them
// blank without it. Served straight from node_modules, so the files always match the installed pdf.js.
export default defineNuxtModule({
  meta: { name: 'pdfjs-wasm' },
  setup(_, nuxt) {
    const dir = createResolver(nuxt.options.rootDir).resolve('node_modules/pdfjs-dist/wasm')
    nuxt.options.nitro.publicAssets ||= []
    nuxt.options.nitro.publicAssets.push({ dir, baseURL: '/pdfjs/wasm', maxAge: 60 * 60 * 24 * 30 })
  },
})
