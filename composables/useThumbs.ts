// Small pictures of pages for the reader's Pages tab. Each is drawn when the browser is idle, one at a time,
// newest request first (the ones just scrolled into view), and kept as an image URL. Only the last 60 are
// kept; older ones are let go and drawn again if they come back into view.
const SIZE = 60
const WIDTH = 132 // CSS px; the drawing itself is up to twice that on a sharp screen

export function useThumbs(pdf: ReturnType<typeof usePdf>) {
  /** Page number → image URL, for the pages drawn so far. */
  const urls = shallowReactive(new Map<number, string>())
  const wanted: number[] = []
  let busy = false
  let idle = 0

  // When the browser is idle; Safari has no idle callback, so a short wait stands in for it.
  const hasIdle = typeof requestIdleCallback === 'function'
  const later = (fn: () => void) => (hasIdle ? requestIdleCallback(fn, { timeout: 400 }) : setTimeout(fn, 60) as unknown as number)
  const cancelLater = (id: number) => (hasIdle ? cancelIdleCallback(id) : clearTimeout(id))

  /** Asks for page `n`; returns at once, the picture arrives in `urls`. */
  function want(n: number) {
    if (urls.has(n)) { touch(n); return }
    const at = wanted.indexOf(n)
    if (at !== -1) wanted.splice(at, 1)
    wanted.push(n)
    pump()
  }
  /** Page `n` scrolled out of view before it was drawn: no need to draw it. */
  function drop(n: number) {
    const at = wanted.indexOf(n)
    if (at !== -1) wanted.splice(at, 1)
  }

  function touch(n: number) {
    const url = urls.get(n)!
    urls.delete(n)
    urls.set(n, url) // a Map keeps insertion order: the first key is the one used longest ago
  }
  function keep(n: number, url: string) {
    urls.set(n, url)
    while (urls.size > SIZE) {
      const [old, oldUrl] = urls.entries().next().value as [number, string]
      URL.revokeObjectURL(oldUrl)
      urls.delete(old)
    }
  }

  function pump() {
    if (busy || !wanted.length || idle) return
    idle = later(async () => {
      idle = 0
      const n = wanted.pop()
      if (n === undefined || urls.has(n)) { pump(); return }
      busy = true
      const canvas = document.createElement('canvas')
      const drawn = await pdf.render(canvas, n, WIDTH).catch(() => null)
      const blob = drawn ? await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/webp', 0.8)) : null
      pdf.release(canvas)
      if (blob && pdf.doc.value) keep(n, URL.createObjectURL(blob))
      busy = false
      pump()
    })
  }

  function clear() {
    if (idle) cancelLater(idle)
    idle = 0
    wanted.length = 0
    for (const url of urls.values()) URL.revokeObjectURL(url)
    urls.clear()
  }
  onBeforeUnmount(clear)

  return { urls, want, drop, clear }
}
