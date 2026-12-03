<template>
  <div ref="stage" class="stage" :class="{ over: overflowing }" @click="onTap" @touchstart.passive="onTouchStart"
    @touchmove.passive="onTouchMove" @touchend.passive="onTouchEnd" @touchcancel.passive="onTouchCancel">
    <!-- The spread on screen and its neighbours, drawn ahead and stacked in one place, so a turn shows a page that is ready. -->
    <div ref="stack" class="stack">
      <div v-for="leaf in leaves" :key="leaf.key" class="leaf" :class="{ on: leaf.key === top }" :data-leaf="leaf.key"
        :style="{ gap: `${gap}px` }" :inert="leaf.key !== top || undefined" :aria-hidden="leaf.key !== top || undefined">
        <BookPage v-for="n in leaf.pages" :key="n" :pdf="pdf" :n="n" :width="box.w" :height="box.h" :textless="scan"
          :active="leaf.key === top || leaf.key === key(shown) || warm" :query="leaf.key === top ? query : ''" @drawn="onDrawn(leaf.key)" />
        <span class="shade" aria-hidden="true" />
      </div>
    </div>
    <button type="button" class="turn prev" aria-label="Previous page" :disabled="shown[0] <= 1" @click.stop="turnBy(-1)">
      <LucideChevronLeft :size="22" aria-hidden="true" />
    </button>
    <button type="button" class="turn next" aria-label="Next page" :disabled="last >= total" @click.stop="turnBy(1)">
      <LucideChevronRight :size="22" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup lang="ts">
import type { ReaderTurn } from '~/composables/useReading'
import type { TurnKind } from '~/composables/useTurn'

// Paged reading: one page, or two side by side on a wide screen. Tap the sides or swipe to turn (the page
// follows the finger); tap the middle to show or hide the controls; swipe down to close. Zoomed past the
// screen, the page pans instead. Two fingers zoom.
const props = defineProps<{
  pdf: ReturnType<typeof usePdf>
  shown: number[]
  /** The spreads before and after, drawn ahead (empty when there are none, or when zoomed in far). */
  behind: number[]
  ahead: number[]
  total: number
  box: { w: number; h: number }
  gap: number
  overflowing: boolean
  turnStyle: ReaderTurn
  scan?: boolean
  zoom: number
  query?: string
}>()
const emit = defineEmits<{ turn: [dir: 1 | -1]; middle: []; close: []; zoom: [z: number] }>()

const stage = ref<HTMLElement | null>(null)
const stack = ref<HTMLElement | null>(null)
const last = computed(() => props.shown[props.shown.length - 1] ?? 1)
const key = (pages: number[]) => pages.join('-')
const engine = useTurn()
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
usePinch(stage, stack, () => props.zoom, z => emit('zoom', z))

/** The leaf on screen. It changes when the leaf turned to is drawn and its turn begins. */
const top = ref(key(props.shown))
const topPages = () => top.value.split('-').map(Number)
/** Neighbours are drawn once the page on screen is: it goes first. */
const warm = ref(false)

const leaves = computed(() => {
  const list = [props.shown, props.ahead, props.behind, topPages()].filter(p => p.length)
  const seen = new Set<string>()
  return list.map(pages => ({ key: key(pages), pages })).filter(l => !seen.has(l.key) && seen.add(l.key))
})

const leafEl = (k: string) => stack.value?.querySelector<HTMLElement>(`[data-leaf="${k}"]`) ?? null
const isDrawn = (k: string) => {
  const canvases = leafEl(k)?.querySelectorAll('canvas')
  return !!canvases?.length && Array.from(canvases).every(c => c.width > 0)
}

/* Waiting for a leaf to be drawn before turning to it, so a turn never shows an empty page. */
const waiting = new Map<string, () => void>()
function onDrawn(k: string) {
  if (k === top.value) warm.value = true
  if (isDrawn(k)) { waiting.get(k)?.(); waiting.delete(k) }
}
function whenDrawn(k: string) {
  if (isDrawn(k)) return Promise.resolve()
  return new Promise<void>((resolve) => {
    waiting.set(k, resolve)
    setTimeout(resolve, 1500) // a page that is slow to arrive shows its placeholder rather than hold the reader up
  })
}

function kindFor(from: number[], to: number[]): TurnKind {
  if (reduced() || props.overflowing) return 'fade'
  const near = to[0] === (from[from.length - 1] ?? 0) + 1 || to[to.length - 1] === from[0] - 1
  return near ? props.turnStyle : 'fade'
}

let ticket = 0
watch(() => key(props.shown), async (k) => {
  if (k === top.value || k === engine.target()) return // already on screen, or a finger is turning to it
  engine.finish()
  if (k === top.value) return
  const t = ++ticket
  await nextTick()
  await whenDrawn(k)
  if (t !== ticket || k !== key(props.shown)) return
  const from = topPages()
  const out = leafEl(top.value)
  const into = leafEl(k)
  if (!out || !into) { top.value = k; return }
  const dir = props.shown[0] > from[0] ? 1 : -1
  engine.prepare({ out, into, dir, kind: kindFor(from, props.shown) }, k).play(() => { top.value = k })
})

/* Taps and the side arrows. A turn still running ends at once (the watcher above), never queues. */
function turnBy(d: 1 | -1) { emit('turn', d) }
function onTap(e: MouseEvent) {
  if (swiped) { swiped = false; return }
  // Selecting words is not a tap.
  if (window.getSelection()?.toString()) return
  if (props.overflowing || !stage.value) { emit('middle'); return }
  const r = stage.value.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width
  if (x < 0.28) turnBy(-1)
  else if (x > 0.72) turnBy(1)
  else emit('middle')
}

/* Touch: the page follows the finger. Let go past a quarter of the way, or flick, and it turns; else it springs back. */
type Drag = ReturnType<typeof engine.prepare>
/** Where the finger went down, and its last position, time and speed (px/ms) for telling a flick. */
let touch: { x: number; y: number; px: number; pt: number; v: number } | null = null
let drag: { turn: Drag; dir: 1 | -1; target: string; width: number; p: number } | null = null
let swiped = false
function onTouchStart(e: TouchEvent) {
  const t = e.touches[0]
  if (e.touches.length !== 1) { cancelDrag(); touch = null; return }
  touch = { x: t.clientX, y: t.clientY, px: t.clientX, pt: e.timeStamp, v: 0 }
}
function onTouchMove(e: TouchEvent) {
  if (!touch || e.touches.length !== 1 || props.overflowing || reduced()) return
  const x = e.touches[0].clientX
  const dx = x - touch.x
  const dy = e.touches[0].clientY - touch.y
  if (!drag && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) startDrag(dx < 0 ? 1 : -1)
  if (drag) {
    drag.p = Math.min(1, Math.max(0, (-drag.dir * dx) / drag.width))
    drag.turn.seek(drag.p)
  }
  const dt = e.timeStamp - touch.pt
  if (dt > 0) touch.v = (x - touch.px) / dt
  touch.px = x
  touch.pt = e.timeStamp
}
function startDrag(dir: 1 | -1) {
  const target = key(dir > 0 ? props.ahead : props.behind)
  const out = leafEl(top.value)
  const into = target ? leafEl(target) : null
  if (!out || !into || !isDrawn(target)) return
  engine.finish()
  const turn = engine.prepare({ out, into, dir, kind: props.turnStyle, drag: true }, target)
  drag = { turn, dir, target, width: Math.max(160, out.getBoundingClientRect().width * 0.9), p: 0 }
}
function onTouchEnd(e: TouchEvent) {
  if (!touch) return
  const t = e.changedTouches[0]
  const dx = t.clientX - touch.x
  const dy = t.clientY - touch.y
  // Speed as the finger left the glass (px per ms); a finger that stopped first has none.
  const speed = e.timeStamp - touch.pt < 80 ? touch.v : 0
  touch = null
  if (drag) {
    const d = drag
    drag = null
    swiped = true
    if (d.p > 0.25 || -d.dir * speed > 0.45) {
      d.turn.play(() => { top.value = d.target })
      emit('turn', d.dir)
    }
    else d.turn.back(() => {})
  }
  // No drag (reduced motion, or the page is not ready): a plain swipe still turns.
  else if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) { swiped = true; emit('turn', dx < 0 ? 1 : -1) }
  else if (dy > 110 && Math.abs(dy) > Math.abs(dx) * 1.6) { swiped = true; emit('close') }
  // A swipe can still end in a click; that click must not turn the page a second time.
  if (swiped) setTimeout(() => (swiped = false), 450)
}
function cancelDrag() {
  drag?.turn.back(() => {})
  drag = null
}
function onTouchCancel() { cancelDrag(); touch = null }

// A new layout (spread on or off, a new size) starts the stack again from the pages now shown.
watch([() => props.box.w, () => props.box.h, () => props.shown.length], () => { engine.finish(); top.value = key(props.shown) })
onBeforeUnmount(() => { engine.finish(); waiting.clear() })
defineExpose({ stage })
</script>

<style scoped>
.stage {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: var(--r-pad-top) 12px var(--r-pad-bottom);
  overflow: hidden;
  touch-action: pan-y;
}

.stage.over {
  place-items: start center;
  overflow: auto;
  touch-action: pan-x pan-y;
}

/* Every leaf in the same cell: the one on screen over the others, which wait unseen. */
.stack { position: relative; display: grid; perspective: 1800px; }

.leaf {
  position: relative;
  grid-area: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  visibility: hidden;
  /* The page's own ground under it: a leaf is a group of its own (moved, faded, layered in a turn), and the
     paper themes multiply the page picture onto the ground, which needs that ground inside the group. */
  background: var(--r-ground);
  transition: background-color 320ms ease;
}

.leaf.on { visibility: visible; }

/* The shadow a turning page casts (opacity is animated, from 0). */
.shade {
  position: absolute;
  inset: 0;
  z-index: 2;
  opacity: 0;
  pointer-events: none;
  background: linear-gradient(90deg, rgb(0 0 0 / 0.7), rgb(0 0 0 / 0.15) 60%, transparent); /* taste-skill-ignore: the shadow of a turning page, part of the turn */
}

/* The turning sheet of a two-page spread, made by composables/useTurn.ts. */
.stage :deep(.flip) {
  position: absolute;
  z-index: 3;
  transform-style: preserve-3d;
  will-change: transform;
}

.stage :deep(.flip-face) {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: var(--r-ground);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  overflow: hidden;
}

.stage :deep(.flip-face.back) { transform: rotateY(180deg); }
.stage :deep(.flip-face canvas) { display: block; filter: var(--r-filter); mix-blend-mode: var(--r-blend); }

.stage :deep(.flip-shade) {
  position: absolute;
  inset: 0;
  opacity: 0;
  background: linear-gradient(90deg, rgb(0 0 0 / 0.55), transparent 70%); /* taste-skill-ignore: light on a turning page, part of the turn */
}

.stage :deep(.flip-face.back .flip-shade) { transform: scaleX(-1); }

/* Side arrows: visible on a mouse; invisible tap zones do the same job on touch. */
.turn {
  position: absolute;
  top: 50%;
  display: none;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-top: -24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--r-control);
  color: var(--r-ink);
  cursor: pointer;
  opacity: 0;
  z-index: 4;
  transition: opacity 200ms ease, background-color var(--dur-hover) ease, transform var(--dur-press) var(--ease-out);
}

.turn.prev { left: max(16px, env(safe-area-inset-left, 0px)); }
.turn.next { right: max(16px, env(safe-area-inset-right, 0px)); }
.turn:disabled { visibility: hidden; }
.turn:focus-visible { opacity: 1; }
.turn:active { transform: scale(0.92); }

@media (hover: hover) and (pointer: fine) {
  .turn { display: grid; }
  .stage:hover .turn { opacity: 0.85; }
  .turn:hover { background: var(--r-control-hover); }
}

.reader.focus .turn, .reader.still .turn { display: none; }

@media (prefers-reduced-motion: reduce) {
  .turn { transition: opacity 120ms ease; }
}
</style>
