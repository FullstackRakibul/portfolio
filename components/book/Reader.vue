<template>
  <div ref="root" class="reader" :data-r="book.embed ? 'original' : theme" :data-scan="scan || undefined"
    :class="{ bare: !chrome && !book.embed, focus, still: still && (focus || full) }"
    role="dialog" aria-modal="true" :aria-label="`Reading ${book.title}`" tabindex="-1"
    :style="{ '--warm': prefs.warmth / 100, '--dim': 1 - prefs.brightness / 100 }" @focusin="onFocusIn" @keydown.tab="trap">
    <header class="top">
      <div class="side">
        <button type="button" class="ic" aria-label="Close book" title="Close (Esc)" @click="emit('close')"><LucideX :size="20" aria-hidden="true" /></button>
        <button v-if="ready" type="button" class="ic" :aria-expanded="sheet === 'panel'" aria-label="Pages, contents and bookmarks"
          title="Pages and contents" @click.stop="togglePanel(toc?.length ? 'contents' : 'pages')"><LucideList :size="19" aria-hidden="true" /></button>
      </div>
      <div class="who">
        <h1 :lang="langOf(book.title)">{{ book.title }}</h1>
        <p v-if="book.latin">{{ book.latin.title }} · {{ book.latin.author }}</p>
        <p v-else :lang="langOf(book.author)">{{ book.author }}</p>
      </div>
      <div class="side end">
        <a v-if="book.embed" class="ic" :href="book.embed" target="_blank" rel="noopener noreferrer" aria-label="Open in a new tab"
          title="Open in a new tab"><LucideExternalLink :size="18" aria-hidden="true" /></a>
        <template v-else-if="ready">
          <button type="button" class="ic hide-xs" aria-label="Search in the book" title="Search (/)" @click.stop="togglePanel('search')">
            <LucideSearch :size="18" aria-hidden="true" />
          </button>
          <button type="button" class="ic" :aria-pressed="marked" :aria-label="marked ? `Remove bookmark on page ${page}` : `Bookmark page ${page}`"
            title="Bookmark (B)" @click.stop="toggleBookmark(book.slug, page)">
            <LucideBookmarkCheck v-if="marked" :size="18" aria-hidden="true" />
            <LucideBookmark v-else :size="18" aria-hidden="true" />
          </button>
          <button type="button" class="ic aa-btn" :aria-expanded="sheet === 'aa'" aria-label="Reading settings" title="Reading settings"
            @click.stop="sheet = sheet === 'aa' ? '' : 'aa'">Aa</button>
          <button v-if="canFull" type="button" class="ic hide-xs" :aria-pressed="full" aria-label="Full screen"
            :title="full ? 'Exit full screen (Shift+F)' : 'Full screen (Shift+F)'" @click.stop="toggleFull">
            <LucideMinimize2 v-if="full" :size="18" aria-hidden="true" />
            <LucideMaximize2 v-else :size="18" aria-hidden="true" />
          </button>
        </template>
      </div>
    </header>

    <BookSettings v-if="sheet === 'aa'" :can-spread="wide && pdf.aspect.value < 1" :book="book" :page="page" :can-full="canFull" :can-wake="wake.supported.value"
      @focus="enterFocus" />
    <BookPanel v-if="sheet === 'panel'" v-model:tab="panelTab" v-model:highlight="highlight" :pdf="pdf" :thumbs="thumbs" :slug="book.slug"
      :page="page" :shown="shown" :toc="toc" :scan="scan" @go="fromPanel" />
    <BookKeys v-if="sheet === 'keys'" />

    <!-- Online flipbook: shown as it is. -->
    <div v-if="book.embed" class="embed">
      <div v-if="!frameReady" class="state"><span class="spin" role="status" aria-label="Loading book" /></div>
      <iframe :src="book.embed" :title="book.title" allow="fullscreen" allowfullscreen referrerpolicy="no-referrer" @load="frameReady = true" />
    </div>
    <template v-else>
      <div ref="probe" class="probe" aria-hidden="true" />
      <div v-if="pdf.loading.value" class="state" role="status">
        <span class="spin" aria-hidden="true" />
        <p class="opening lab-num">Opening…<template v-if="pdf.percent.value !== null"> {{ pdf.percent.value }}%</template></p>
        <p v-if="pdf.ranged.value" class="sub">Only the parts you read are downloaded.</p>
      </div>
      <BookFallback v-else-if="pdf.error.value" :src="book.pdf!" :title="book.title" />
      <BookPaged v-else-if="ready && prefs.mode === 'paged'" :pdf="pdf" :shown="shown" :behind="near.behind" :ahead="near.ahead" :total="total"
        :box="box" :gap="GAP" :overflowing="overflowing" :turn-style="prefs.turn" :scan="scan" :zoom="prefs.zoom" :query="highlight"
        @turn="go" @middle="onMiddle" @close="emit('close')" @zoom="z => setPrefs({ zoom: z })" />
      <BookScroll v-else-if="ready" ref="scroller" :pdf="pdf" :total="total" :page="page" :box="box" :gap="16" :query="highlight"
        :scan="scan" @update:page="onScrolled" @middle="onMiddle" />
    </template>

    <!-- Eye comfort: a warm night-light and a dimmer, over the page and under the controls. -->
    <div class="comfort warm" aria-hidden="true" />
    <div class="comfort dim" aria-hidden="true" />
    <BookRuler v-if="focus && prefs.ruler && ready" ref="ruler" />

    <!-- While the bars are away: how far through the book, as a hairline along the foot. -->
    <div v-if="ready" class="hair" aria-hidden="true"><span :style="{ transform: `scaleX(${done})` }" /></div>
    <button v-if="focus" type="button" class="exit-focus" :class="{ shown: exitShown }" @click="leaveFocus">Exit focus</button>
    <div v-if="session.breakDue.value" class="toast" role="alert">
      <p><strong>Time to rest your eyes.</strong> Look at something about 20 feet (6 m) away for 20 seconds.</p>
      <button type="button" class="ic-text" @click="session.dismissBreak()">Done</button>
    </div>
    <p class="sr-only" aria-live="polite">{{ announce }}</p>

    <BookBar v-if="ready" ref="bar" class="bottom" :page="page" :last="last" :total="total" :elapsed="session.elapsed.value"
      :seconds-left="secondsLeft" @jump="n => jump(n, true)" />
  </div>
</template>

<script setup lang="ts">
import { langOf, type Book } from '~/data/books'
import type { OutlineItem } from '~/composables/usePdf'
import type { PanelTab } from '~/composables/useReading'

const props = defineProps<{ book: Book; start?: number }>()
const emit = defineEmits<{ close: []; page: [n: number] }>()

const GAP = 6
const { prefs, theme, progress, setPage, setPrefs, marksOf, toggleBookmark, paceOf } = useReading()
const pdf = usePdf()
const thumbs = useThumbs(pdf)
const covers = useCovers()
const sound = usePageSound()
const wake = useWakeLock(computed(() => prefs.value.awake))
const slug = computed(() => props.book.slug)
const session = useSession(slug, computed(() => prefs.value.breaks))
/** The shelf puts focus back on the book that was open. */
const returnTo = useState<string>('bookshelf-return', () => '')

const root = ref<HTMLElement | null>(null)
const probe = ref<HTMLElement | null>(null)
const bar = ref<{ focusField: () => void } | null>(null)
const scroller = ref<{ scrollBy: (dy: number) => void } | null>(null)
const ruler = ref<{ move: (d: 1 | -1) => void } | null>(null)
const chrome = ref(true)
const focus = ref(false)
const exitShown = ref(false)
const sheet = ref<'' | 'aa' | 'panel' | 'keys'>('')
const panelTab = ref<PanelTab>('pages')
const highlight = ref('')
const frameReady = ref(false)
const announce = ref('')
const toc = ref<OutlineItem[] | null>(null)
/** Pictures of pages, no text: from the book's data, or found when its first pages hold no words. */
const scan = ref(!!props.book.scan)
/** The area pages may use: the screen less the bars' room. */
const size = reactive({ w: 0, h: 0 })
const { still, full, canFull, enterFull, exitFull, toggleFull } = useReaderChrome({ root, chrome, focus, sheetOpen: () => !!sheet.value })

const total = computed(() => pdf.pages.value)
const ready = computed(() => total.value > 0 && !pdf.error.value)
const wide = computed(() => size.w >= 860 && size.w > size.h * 1.15)
// Two pages side by side only for upright pages: a landscape scan (two book pages to a sheet) is a spread already.
const spread = computed(() => prefs.value.mode === 'paged' && wide.value && prefs.value.spread === 'auto' && pdf.aspect.value < 1)
// Spreads pair 2–3, 4–5 …; the first page stands alone, like a book's right-hand cover.
const startOf = (n: number) => (!spread.value || n <= 1 ? n : n % 2 === 0 ? n : n - 1)
const spreadAt = (n: number) => (n < 1 || n > total.value ? [] : !spread.value || n === 1 || n >= total.value ? [n] : [n, n + 1])

const page = ref(Math.max(1, props.start ?? progress.value[props.book.slug]?.page ?? 1))
const shown = computed(() => spreadAt(page.value))
const last = computed(() => (prefs.value.mode === 'scroll' ? page.value : shown.value[shown.value.length - 1]))
const marked = computed(() => marksOf(props.book.slug).includes(page.value))
const secondsLeft = computed(() => { const p = paceOf(props.book.slug); return p ? (total.value - last.value) * p : null })
const done = computed(() => (total.value > 1 ? (last.value - 1) / (total.value - 1) : 1))

/* Page boxes: fitted to the area, then zoomed. Every page shares the first page's shape until drawn. */
const box = computed(() => {
  const a = pdf.aspect.value
  const count = spread.value ? 2 : 1
  const col = (size.w - GAP * (count - 1)) / count
  const w = Math.max(120, prefs.value.fit === 'width' ? col : Math.min(col, size.h * a)) * prefs.value.zoom
  return { w, h: w / a }
})
const overflowing = computed(() => box.value.w * (spread.value ? 2 : 1) > size.w + 1 || box.value.h > size.h + 1)
/** The spreads either side, drawn ahead so a turn shows a ready page. Not when zoomed in far: too many pixels. */
const near = computed(() => (overflowing.value || prefs.value.zoom > 1.5
  ? { behind: [], ahead: [] }
  : { behind: spreadAt(startOf(Math.max(1, page.value - (spread.value ? 2 : 1)))).filter(n => n < page.value), ahead: spreadAt(last.value + 1) }))

/** Goes to page `n`. A jump (slider, page field, Pages tab, G) is announced; an ordinary turn is not. */
function jump(n: number, say = false) {
  if (!total.value) return
  const next = startOf(Math.min(total.value, Math.max(1, Math.round(n))))
  if (say) announce.value = `Page ${next} of ${total.value}`
  if (next === page.value) return
  session.turned()
  page.value = next
}
function go(d: 1 | -1) {
  const before = page.value
  if (prefs.value.mode === 'scroll') jump(page.value + d)
  else if (d > 0) jump(last.value + 1)
  else jump(spread.value && page.value > 2 ? page.value - 2 : page.value - 1)
  if (page.value !== before && prefs.value.sound && prefs.value.mode === 'paged') sound.play()
  // The bars step aside for reading, unless keyboard focus is in them.
  if (!focus.value && !document.activeElement?.closest('.top, .bottom')) chrome.value = false
  sheet.value = ''
}
function onScrolled(n: number) { session.turned(); page.value = n; if (!focus.value && !sheet.value) chrome.value = false }
function fromPanel(n: number) { jump(n, true); if (size.w < 720) sheet.value = '' }

watch([page, total], () => {
  if (!total.value) return
  setPage(props.book.slug, last.value, total.value)
  emit('page', page.value)
  pdf.prefetch(last.value + (spread.value ? 3 : 2))
})
watch([spread, () => prefs.value.mode], () => { page.value = startOf(page.value) })

function togglePanel(tab: PanelTab) {
  if (sheet.value === 'panel' && panelTab.value === tab) sheet.value = ''
  else { panelTab.value = tab; sheet.value = 'panel' }
}

/* Focus mode: nothing on screen but the page (and the ruler, if on), and the whole screen if allowed. */
let exitTimer = 0
let fullForFocus = false
function enterFocus() {
  focus.value = true; chrome.value = false; sheet.value = ''; root.value?.focus()
  if (prefs.value.focusFull && !full.value) { fullForFocus = true; enterFull() }
}
function leaveFocus() {
  focus.value = false; chrome.value = true; exitShown.value = false
  if (fullForFocus) { fullForFocus = false; exitFull() }
}
function onMiddle() {
  if (sheet.value) { sheet.value = ''; return }
  if (!focus.value) { chrome.value = !chrome.value; return }
  exitShown.value = true
  clearTimeout(exitTimer)
  exitTimer = window.setTimeout(() => (exitShown.value = false), 2500)
}
/** G: the page field, ready to type in. */
async function goTo() {
  if (focus.value) leaveFocus()
  chrome.value = true
  sheet.value = ''
  await nextTick()
  bar.value?.focusField()
}

const keys = useReaderKeys({
  ready: () => ready.value && !props.book.embed,
  scroll: () => prefs.value.mode === 'scroll',
  rulerOn: () => focus.value && prefs.value.ruler,
  viewHeight: () => size.h,
  close() {
    if (sheet.value) sheet.value = ''
    else if (focus.value) leaveFocus()
    else emit('close')
  },
  go, jump, total: () => total.value, scroller, ruler,
  focus: () => (focus.value ? leaveFocus() : enterFocus()),
  fullscreen: () => { if (canFull.value) toggleFull() },
  goTo,
  search: () => togglePanel('search'),
  bookmark: () => toggleBookmark(props.book.slug, page.value),
  keysSheet: () => { sheet.value = sheet.value === 'keys' ? '' : 'keys' },
})

/* A modal: Tab cycles within the reader, and a control taking focus brings the bars back. */
function trap(e: KeyboardEvent) {
  const els = Array.from(root.value?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, iframe, [tabindex="0"]') ?? [])
    .filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert]'))
  if (!els.length) return
  const first = els[0]
  const end = els[els.length - 1]
  if (e.shiftKey && (document.activeElement === first || document.activeElement === root.value)) { e.preventDefault(); end.focus() }
  else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first.focus() }
}
function onFocusIn(e: FocusEvent) {
  if (!focus.value && (e.target as HTMLElement)?.closest('.top, .bottom')) chrome.value = true
}

/** No words on the first three pages: a scan, whatever the data says. */
async function detectScan() {
  if (scan.value) return
  const words = await Promise.all([1, 2, 3].filter(n => n <= total.value).map(n => pdf.textOf(n).catch(() => 'x')))
  if (words.every(w => !w.trim())) scan.value = true
}

let ro: ResizeObserver | null = null
onMounted(async () => {
  document.documentElement.style.overflow = 'hidden'
  root.value?.focus()
  window.addEventListener('keydown', keys.onKey)
  if (!props.book.pdf) return
  await nextTick()
  ro = new ResizeObserver(([entry]) => { size.w = entry.contentRect.width; size.h = entry.contentRect.height })
  if (probe.value) ro.observe(probe.value)
  await pdf.open(props.book.pdf)
  if (!total.value) return
  page.value = startOf(Math.min(page.value, total.value))
  pdf.outline().then((t) => { toc.value = t }).catch(() => { toc.value = [] })
  setTimeout(detectScan, 800)
  // Page 1 as this book's cover on the shelf, made once, from the file already open.
  await covers.loadAll()
  if (!covers.has(props.book.slug)) setTimeout(() => pdf.thumbnail().then(b => b && covers.put(props.book.slug, b)), 1200)
})
onBeforeUnmount(() => {
  document.documentElement.style.overflow = ''
  window.removeEventListener('keydown', keys.onKey)
  ro?.disconnect()
  clearTimeout(exitTimer)
  session.turned()
  pdf.close()
  returnTo.value = props.book.slug
})
</script>

<style scoped src="./reader.css"></style>
