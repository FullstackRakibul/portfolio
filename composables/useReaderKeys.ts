// Every key the reader answers to (the list a reader sees is components/book/Keys.vue; keep the two together).
// A key already handled by a control inside the reader (arrows in the Pages grid, typing in a field) is left
// to it.
import type { Ref } from 'vue'
import { nextZoom } from './useReading'

export function useReaderKeys(o: {
  ready: () => boolean
  scroll: () => boolean
  rulerOn: () => boolean
  viewHeight: () => number
  total: () => number
  scroller: Ref<{ scrollBy: (dy: number) => void } | null>
  ruler: Ref<{ move: (d: 1 | -1) => void } | null>
  close: () => void
  go: (d: 1 | -1) => void
  jump: (n: number, say?: boolean) => void
  focus: () => void
  fullscreen: () => void
  goTo: () => void
  search: () => void
  bookmark: () => void
  keysSheet: () => void
}) {
  const { prefs, theme, setPrefs } = useReading()
  const THEMES = ['original', 'paper', 'sepia', 'dim', 'night'] as const

  function zoom(d: 1 | -1) { const z = nextZoom(prefs.value.zoom, d); if (z) setPrefs({ zoom: z }) }

  function onKey(e: KeyboardEvent) {
    const typing = (e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable="true"]')
    if (e.key === 'Escape') {
      e.preventDefault()
      o.close()
      return
    }
    if (e.defaultPrevented || typing || e.metaKey || e.ctrlKey || e.altKey || !o.ready()) return
    const scroll = o.scroll()
    const handled = (() => {
      switch (e.key) {
        case 'ArrowRight': case 'PageDown': o.go(1); return true
        case 'ArrowLeft': case 'PageUp': o.go(-1); return true
        case ' ': if (scroll) o.scroller.value?.scrollBy((e.shiftKey ? -1 : 1) * o.viewHeight() * 0.85); else o.go(e.shiftKey ? -1 : 1); return true
        case 'ArrowDown': case 'ArrowUp': {
          const d = e.key === 'ArrowDown' ? 1 : -1
          if (o.rulerOn() && !scroll) o.ruler.value?.move(d)
          else if (scroll) o.scroller.value?.scrollBy(d * 84)
          else return false
          return true
        }
        case 'Home': o.jump(1, true); return true
        case 'End': o.jump(o.total(), true); return true
        case 'f': case 'F': if (e.shiftKey) o.fullscreen(); else o.focus(); return true
        case 'g': case 'G': o.goTo(); return true
        case 't': case 'T': setPrefs({ theme: THEMES[(THEMES.indexOf(theme.value) + 1) % THEMES.length] }); return true
        case '/': o.search(); return true
        case 'b': case 'B': o.bookmark(); return true
        case '+': case '=': zoom(1); return true
        case '-': case '_': zoom(-1); return true
        case '?': o.keysSheet(); return true
        default: return false
      }
    })()
    if (handled) e.preventDefault()
  }

  return { onKey }
}
