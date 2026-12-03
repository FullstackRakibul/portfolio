// When the reader's controls show, and the screen around them. With a mouse, moving it brings the bars back
// and three seconds of stillness sends them away again, except while the pointer rests on a bar, a sheet is
// open, or keyboard focus is in the bars. In focus mode and fullscreen the cursor goes with them. Fullscreen
// itself (the Fullscreen API, on the reader) is offered only where the browser has it: not on iPhone.
import type { Ref } from 'vue'

const STILL_MS = 3000

export function useReaderChrome(o: {
  root: Ref<HTMLElement | null>
  /** The bars are on screen. */
  chrome: Ref<boolean>
  focus: Ref<boolean>
  /** A sheet (settings, panel, shortcuts) is open. */
  sheetOpen: () => boolean
}) {
  /** The pointer has rested a while: the cursor hides in focus mode and fullscreen. */
  const still = ref(false)
  const full = ref(false)
  const canFull = ref(false)
  let timer = 0
  let travelled = 0
  let last: { x: number; y: number } | null = null

  const inBars = (el: Element | null) => !!el?.closest('.top, .bottom')
  let overBar = false

  function rest() {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      still.value = true
      if (o.focus.value || o.sheetOpen() || overBar || inBars(document.activeElement)) return
      o.chrome.value = false
    }, STILL_MS)
  }

  function onPointerMove(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return
    overBar = inBars(e.target as Element)
    // A nudge of the desk is not a request: the bars come back after a few pixels of real movement.
    if (last) travelled += Math.abs(e.clientX - last.x) + Math.abs(e.clientY - last.y)
    last = { x: e.clientX, y: e.clientY }
    if (travelled < 6) return
    travelled = 0
    still.value = false
    if (!o.focus.value) o.chrome.value = true
    rest()
  }

  async function enterFull() {
    if (!canFull.value || document.fullscreenElement) return
    await o.root.value?.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
  }
  async function exitFull() {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
  }
  const toggleFull = () => (full.value ? exitFull() : enterFull())
  const onFullChange = () => { full.value = document.fullscreenElement === o.root.value }

  onMounted(() => {
    canFull.value = !!document.fullscreenEnabled && typeof o.root.value?.requestFullscreen === 'function'
    o.root.value?.addEventListener('pointermove', onPointerMove)
    document.addEventListener('fullscreenchange', onFullChange)
  })
  onBeforeUnmount(() => {
    clearTimeout(timer)
    o.root.value?.removeEventListener('pointermove', onPointerMove)
    document.removeEventListener('fullscreenchange', onFullChange)
    exitFull()
  })

  return { still, full, canFull, enterFull, exitFull, toggleFull }
}
