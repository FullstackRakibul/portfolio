<template>
  <ol ref="grid" class="thumbs" aria-label="Pages" @keydown="onKey">
    <li v-for="n in total" :key="n" :data-n="n">
      <button type="button" class="th" :class="{ here: isHere(n) }" :tabindex="n === cursor ? 0 : -1"
        :aria-current="isHere(n) ? 'page' : undefined" :aria-label="`Page ${n}${marks.includes(n) ? ', bookmarked' : ''}`"
        @click="emit('go', n)" @focus="cursor = n">
        <span class="pic" :style="{ aspectRatio: aspect }">
          <img v-if="thumbs.urls.get(n)" :src="thumbs.urls.get(n)" alt="" decoding="async">
          <LucideBookmark v-if="marks.includes(n)" class="ribbon" :size="16" aria-hidden="true" />
        </span>
        <span class="n">{{ n }}</span>
      </button>
    </li>
  </ol>
</template>

<script setup lang="ts">
// The Pages tab: every page as a small picture, two to a row. Only pages near the view are drawn (and only
// when the browser is idle). Arrow keys move through the grid; Enter opens the page.
const props = defineProps<{ thumbs: ReturnType<typeof useThumbs>; total: number; shown: number[]; marks: number[]; aspect: number }>()
const emit = defineEmits<{ go: [n: number] }>()

const grid = ref<HTMLOListElement | null>(null)
const cursor = ref(props.shown[0] ?? 1)
const isHere = (n: number) => props.shown.includes(n)
watch(() => props.shown[0], (n) => { if (n) cursor.value = n })

const COLS = 2
function onKey(e: KeyboardEvent) {
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLS, ArrowUp: -COLS, Home: -Infinity, End: Infinity }[e.key]
  if (step === undefined) return
  // Handled here: the reader must not also turn the page.
  e.preventDefault()
  const n = Math.min(props.total, Math.max(1, cursor.value + step))
  cursor.value = n
  grid.value?.querySelector<HTMLElement>(`[data-n="${n}"] button`)?.focus()
}

let io: IntersectionObserver | null = null
onMounted(async () => {
  await nextTick()
  const root = grid.value
  if (!root) return
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const n = Number((e.target as HTMLElement).dataset.n)
      if (e.isIntersecting) props.thumbs.want(n)
      else props.thumbs.drop(n)
    }
  }, { root: root.closest('.pane'), rootMargin: '240px 0px' })
  root.querySelectorAll('li').forEach(li => io!.observe(li))
  root.querySelector(`[data-n="${cursor.value}"]`)?.scrollIntoView({ block: 'center' })
})
onBeforeUnmount(() => io?.disconnect())
</script>

<style scoped>
.thumbs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 12px;
  margin: 12px 0 0;
  padding: 4px 8px 12px;
  list-style: none;
}

.th {
  display: grid;
  gap: 6px;
  justify-items: center;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: var(--r-muted);
  font: 500 12px var(--font-text);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

.pic {
  position: relative;
  display: block;
  width: 100%;
  border-radius: 3px;
  background: var(--r-control);
  overflow: hidden;
  outline: 2px solid transparent;
  outline-offset: 2px;
  transition: outline-color var(--dur-hover) ease;
}

.pic img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: var(--r-filter);
  mix-blend-mode: var(--r-blend);
}

.here .pic { outline-color: var(--r-ink); }
.here .n { color: var(--r-ink); font-weight: 600; }

.ribbon {
  position: absolute;
  top: -2px;
  right: 6px;
  color: var(--r-ink);
  fill: var(--r-ground);
}

@media (hover: hover) {
  .th:not(.here):hover .pic { outline-color: var(--r-control-hover); }
}
</style>
