// The certifications scanner: cards drift through a light beam and decode into their credential data.
// Scanner effect inspired by evervault.com
//
// Server HTML (and no-JS, and prefers-reduced-motion) is a static scroll-snap row. On mount, unless
// motion is reduced, this upgrades it: `animated` turns on the canvases and decode layers, `copies`
// adds clones where the viewport is wider than one set, and a requestAnimationFrame loop positions
// every card from a single `offset`. No layout is read inside the loop.
import type { Ref } from 'vue'
import type { Certification } from '~/data/certifications'
import { Beam } from '~/utils/scanner/beam'
import { decode, decodeMetrics, payload, type DecodeDim } from '~/utils/scanner/decode'
import { Field } from '~/utils/scanner/field'

export interface CertScannerEls {
  /** The section: ←/→ anywhere in it step the carousel. */
  root: Ref<HTMLElement | null>
  stage: Ref<HTMLElement | null>
  /** The list whose children are the card slots. */
  track: Ref<HTMLElement | null>
  field: Ref<HTMLCanvasElement | null>
  beam: Ref<HTMLCanvasElement | null>
}

interface Slot {
  el: HTMLElement
  j: number // position in the ring
  i: number // certificate index
  face: HTMLElement
  code: HTMLElement
  pre: HTMLElement
  flash: HTMLElement
  x: number // last written translateX
  cr: number // last written face clip, %
  cl: number // last written code clip, %
  scanned: boolean
  head: string
}

interface Metrics {
  w: number; h: number; cw: number; step: number
  /** Beam x: the centre, moved left on narrow screens so one card always fits to its right. */
  sx: number
  /** Where Prev/Next/focus park a card: just right of the beam. */
  target: number
  copies: number
  /** Ring length: every card's x wraps within it. */
  R: number
}

interface Drag { id: number; x0: number; x: number; t: number; v: number; active: boolean }
interface Glide { to: number; announce: boolean }

const CRUISE = 36 // px/s
const HOLD_MS = 6000 // pause after Prev/Next
const mod = (a: number, b: number) => ((a % b) + b) % b

export function useCertScanner(certs: readonly Certification[], els: CertScannerEls) {
  const n = certs.length
  const animated = ref(false)
  const copies = ref(1)
  const paused = ref(false)
  const dragging = ref(false)
  const status = ref('')

  // Controller state. Not reactive: the loop reads and writes it every frame.
  let mq: MediaQueryList | null = null
  let broken = false // no 2D canvas: stay static
  let alive = true
  let m: Metrics | null = null
  let slots: Slot[] = []
  let dim: DecodeDim = { cols: 0, rows: 0 }
  let field: Field | null = null
  let beam: Beam | null = null
  let offset = 0
  let vel = 0
  let dir = 1 // +1: cards travel left
  let hover = false
  let focusIn = false
  let holdUntil = 0
  let inView = true
  let drag: Drag | null = null
  let glide: Glide | null = null
  let suppressClick = false
  let suppressTimer = 0
  let raf = 0
  let last = 0
  let decodeClock = 0
  let scanning = false
  let resizeRaf = 0
  let buildId = 0
  const cleanups: Array<() => void> = []

  const isStatic = () => broken || !mq || mq.matches
  const running = () => !paused.value && !hover && !focusIn && performance.now() > holdUntil

  function measure(stage: HTMLElement): Metrics {
    const cs = getComputedStyle(stage)
    const w = parseFloat(cs.getPropertyValue('--card-w'))
    const h = parseFloat(cs.getPropertyValue('--card-h'))
    const gap = parseFloat(cs.getPropertyValue('--card-gap'))
    const cw = stage.clientWidth
    const step = w + gap
    const sx = Math.round(Math.max(20, Math.min(cw / 2, cw - w - 32)))
    const c = Math.max(1, Math.ceil((cw + 2 * step) / (n * step)))
    return { w, h, cw, step, sx, target: sx + 24, copies: c, R: c * n * step }
  }

  /* ---------- build: static row or scanner ---------- */

  async function build() {
    const stage = els.stage.value
    if (!stage) return
    const id = ++buildId
    const still = isStatic()
    const next = measure(stage)
    if (still) { next.copies = 1; next.R = n * next.step }
    animated.value = !still
    copies.value = next.copies
    await nextTick()
    const track = els.track.value
    if (id !== buildId || !alive || !track) return
    m = next
    if (still) { slots = []; glide = null; stop(); return }
    try {
      slots = collect(track)
      const fc = els.field.value
      const bc = els.beam.value
      if (!fc || !bc) throw new Error('scanner canvases missing')
      if (field?.canvas !== fc) field = new Field(fc)
      if (beam?.canvas !== bc) beam = new Beam(bc)
    } catch {
      broken = true
      build()
      return
    }
    applyTheme()
    sizeCanvases()
    measureDecode()
    for (const s of slots) { s.head = payload(certs[s.i]); s.pre.textContent = decode(s.head, dim) }
    layout()
    syncLoop()
  }

  function collect(track: HTMLElement): Slot[] {
    const need = (el: HTMLElement, sel: string) => {
      const found = el.querySelector<HTMLElement>(sel)
      if (!found) throw new Error(`scanner slot is missing ${sel}`)
      return found
    }
    return Array.from(track.children as HTMLCollectionOf<HTMLElement>, (el, j) => ({
      el, j, i: j % n,
      face: need(el, '.face'), code: need(el, '.code'), pre: need(el, '.ascii'), flash: need(el, '.flash'),
      x: Number.NaN, cr: -1, cl: -1, scanned: false, head: '',
    }))
  }

  function measureDecode() {
    if (!m || !slots.length) return
    const cs = getComputedStyle(slots[0].pre)
    dim = decodeMetrics(m.w, m.h, `${cs.fontSize} ${cs.fontFamily}`, parseFloat(cs.lineHeight) || 13)
  }

  /** The band follows the site theme: the canvases switch palette, the CSS tokens do the rest. */
  function applyTheme() {
    const light = document.documentElement.dataset.theme === 'light'
    field?.setLight(light)
    beam?.setLight(light)
  }

  function sizeCanvases() {
    if (!m || !field || !beam) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const small = m.cw < 700
    field.resize(m.cw, m.h, dpr, small ? 180 : 400)
    beam.resize(m.cw, m.h + 50, dpr, m.sx, small ? 0.4 : 1)
  }

  /* ---------- frame ---------- */

  /** Position every card from the offset alone, and clip each against the beam. Writes only changes. */
  function layout() {
    if (!m) return
    const { step, R, w, sx } = m
    const sl = sx - 4
    const sr = sx + 4
    let any = false
    for (const s of slots) {
      const x = mod(s.j * step - offset + step, R) - step
      if (x !== s.x) { s.el.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`; s.x = x }
      let cr: number
      let cl: number
      if (x < sr && x + w > sl) {
        any = true
        const il = Math.max(sl - x, 0)
        const ir = Math.min(sr - x, w)
        cr = (il / w) * 100
        cl = (ir / w) * 100
        if (!s.scanned && il > 0) { s.scanned = true; flash(s) }
      } else {
        cr = cl = x + w < sl ? 100 : 0
        s.scanned = false
      }
      if (cr !== s.cr) { s.face.style.setProperty('--clip-right', `${cr.toFixed(2)}%`); s.cr = cr }
      if (cl !== s.cl) { s.code.style.setProperty('--clip-left', `${cl.toFixed(2)}%`); s.cl = cl }
    }
    scanning = any
  }

  /** One cyan sweep the first time a card touches the beam. */
  function flash(s: Slot) {
    s.flash.animate(
      [{ transform: 'translateX(-100%)', opacity: 0 }, { opacity: 1, offset: 0.5 }, { transform: 'translateX(100%)', opacity: 0 }],
      { duration: 600, easing: 'ease-out' },
    )
  }

  function tick(now: number) {
    raf = requestAnimationFrame(tick)
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
    last = now
    integrate(dt)
    layout()
    field?.frame(dt)
    beam?.frame(dt, scanning)
    decodeClock += dt
    if (decodeClock >= 0.2) { decodeClock = 0; mutate() }
  }

  function integrate(dt: number) {
    if (!dt || drag?.active) return
    if (glide) {
      const d = glide.to - offset
      const k = 1 - Math.exp(-dt * 7)
      offset += d * k
      vel = (d * k) / dt
      if (Math.abs(d) < 0.5) {
        offset = glide.to
        vel = 0
        const g = glide
        glide = null
        if (g.announce) announceCurrent()
      }
      return
    }
    // Ease to cruise (or to a stop while paused): the reference's 0.95 friction per frame at 60 fps.
    const want = running() ? CRUISE * dir : 0
    vel = want + (vel - want) * Math.exp(-dt * 3.1)
    offset += vel * dt
  }

  /** Re-scramble the filler of cards whose decoded side shows: each has a 15% chance per 200ms. */
  function mutate() {
    if (!m) return
    const { sx, w } = m
    for (const s of slots) if (s.x < sx && s.x + w > 0 && Math.random() < 0.15) s.pre.textContent = decode(s.head, dim)
  }

  /* ---------- navigation ---------- */

  function glideToSlot(s: Slot) {
    if (!m) return
    const { step, R, target } = m
    const base = s.j * step - target
    glide = { to: base + Math.round((offset - base) / R) * R, announce: false }
  }

  function nav(delta: number) {
    if (!m) return
    if (!animated.value) {
      // Static row: scroll by one card.
      const track = els.track.value
      const items = track?.children
      if (!track || !items?.length) return
      const stride = items.length > 1 ? (items[1] as HTMLElement).offsetLeft - (items[0] as HTMLElement).offsetLeft : m.w
      const k = Math.min(n - 1, Math.max(0, Math.round(track.scrollLeft / stride) + delta))
      track.scrollTo({ left: k * stride })
      say(`Certificate ${k + 1} of ${n}: ${certs[k].title}`)
      return
    }
    const { step, target } = m
    const from = glide ? glide.to : offset
    glide = { to: (Math.round((from + target) / step) + delta) * step - target, announce: true }
    holdUntil = performance.now() + HOLD_MS
  }

  function announceCurrent() {
    if (!m) return
    let best: Slot | null = null
    let bd = Infinity
    for (const s of slots) {
      const d = Math.abs(s.x - m.target)
      if (d < bd) { bd = d; best = s }
    }
    if (best) say(`Certificate ${best.i + 1} of ${n}: ${certs[best.i].title}`)
  }

  /** Announce through the section's live region; clearing first lets the same message repeat. */
  function say(msg: string) {
    status.value = ''
    requestAnimationFrame(() => { status.value = msg })
  }

  /* ---------- loop ---------- */

  function syncLoop() {
    if (animated.value && inView && !document.hidden) start()
    else stop()
  }
  function start() {
    if (raf) return
    last = performance.now()
    raf = requestAnimationFrame(tick)
  }
  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
  }

  function onResize() {
    cancelAnimationFrame(resizeRaf)
    resizeRaf = requestAnimationFrame(() => {
      const stage = els.stage.value
      if (!m || !stage || !animated.value) return
      const next = measure(stage)
      // Rebuild the DOM only when the copy count or the card size changes.
      if (next.copies !== m.copies || next.w !== m.w || next.h !== m.h) { build(); return }
      if (next.cw === m.cw) return
      m = { ...next, copies: m.copies, R: m.R }
      sizeCanvases()
      for (const s of slots) { s.x = Number.NaN; s.cr = -1; s.cl = -1 }
      layout()
    })
  }

  /* ---------- input ---------- */

  function listen<K extends keyof HTMLElementEventMap>(
    t: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions,
  ) {
    t.addEventListener(type, fn, opts)
    cleanups.push(() => t.removeEventListener(type, fn, opts))
  }

  function bind(root: HTMLElement, stage: HTMLElement, track: HTMLElement) {
    listen(stage, 'pointerdown', (e) => {
      if (!animated.value || e.button !== 0) return
      drag = { id: e.pointerId, x0: e.clientX, x: e.clientX, t: performance.now(), v: 0, active: false }
    })
    listen(stage, 'pointermove', (e) => {
      if (e.pointerType === 'mouse' && !drag?.active) hover = !!(e.target as Element).closest('.slot')
      const d = drag
      if (!d || d.id !== e.pointerId) return
      if (!d.active) {
        if (Math.abs(e.clientX - d.x0) < 6) return
        d.active = true
        glide = null
        try { stage.setPointerCapture(e.pointerId) } catch { /* the pointer is already gone */ }
        dragging.value = true
      }
      const now = performance.now()
      const dx = e.clientX - d.x
      const dt = Math.max(8, now - d.t) / 1000
      offset -= dx
      d.v = 0.75 * (-dx / dt) + 0.25 * d.v
      d.x = e.clientX
      d.t = now
      if (!raf) layout()
    })
    const end = (e: PointerEvent) => {
      const d = drag
      if (!d || d.id !== e.pointerId) return
      drag = null
      if (!d.active) return
      dragging.value = false
      // A fling: velocity clamped to ±4000 px/s, which also sets the drift direction.
      const v = performance.now() - d.t > 90 ? 0 : Math.max(-4000, Math.min(4000, d.v))
      vel = v
      if (Math.abs(v) > 60) dir = Math.sign(v)
      suppressClick = true
      clearTimeout(suppressTimer)
      suppressTimer = window.setTimeout(() => { suppressClick = false }, 60)
    }
    listen(stage, 'pointerup', end)
    listen(stage, 'pointercancel', end)
    listen(stage, 'pointerleave', (e) => { if (e.pointerType === 'mouse') hover = false })
    // A drag that ends on a button or link is not a click.
    listen(stage, 'click', (e) => { if (suppressClick) { e.preventDefault(); e.stopPropagation() } }, { capture: true })

    // Horizontal wheel and trackpad (or Shift+wheel) only: a vertical wheel keeps scrolling the page.
    listen(stage, 'wheel', (e) => {
      if (!animated.value) return
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0)
      if (!dx) return
      e.preventDefault()
      glide = null
      vel = 0
      offset += dx * (e.deltaMode === 1 ? 16 : 1)
      if (!raf) layout()
    }, { passive: false })

    // Focus would scroll the clipped stage; keep it pinned.
    listen(stage, 'scroll', () => { if (animated.value) stage.scrollLeft = 0 })

    // Keyboard focus pauses and glides its card into the readable zone. A mouse click on Copy also
    // focuses, but must not slide the card out from under the pointer, so only :focus-visible counts.
    listen(track, 'focusin', (e) => {
      const t = e.target as HTMLElement
      if (!animated.value || !t.matches(':focus-visible')) return
      focusIn = true
      const li = t.closest('.slot')
      const s = slots.find(x => x.el === li)
      if (s) glideToSlot(s)
    })
    listen(track, 'focusout', (e) => { if (!track.contains(e.relatedTarget as Node | null)) focusIn = false })

    listen(root, 'keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return // Alt+← is the browser's Back
      e.preventDefault()
      nav(e.key === 'ArrowRight' ? 1 : -1)
    })

    const io = new IntersectionObserver(([en]) => { inView = !!en?.isIntersecting; syncLoop() }, { rootMargin: '100px' })
    io.observe(stage)
    const ro = new ResizeObserver(onResize)
    ro.observe(stage)
    const onVis = () => syncLoop()
    document.addEventListener('visibilitychange', onVis)
    const onMQ = () => build()
    mq?.addEventListener('change', onMQ)
    const themeObs = new MutationObserver(applyTheme)
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    cleanups.push(() => {
      io.disconnect()
      ro.disconnect()
      themeObs.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      mq?.removeEventListener('change', onMQ)
    })
  }

  onMounted(() => {
    const root = els.root.value
    const stage = els.stage.value
    const track = els.track.value
    if (!root || !stage || !track || !n) return
    mq = matchMedia('(prefers-reduced-motion: reduce)')
    bind(root, stage, track)
    build()
    // The decode grid is measured in the mono face; measure again once it has loaded.
    document.fonts?.ready.then(() => {
      if (!alive || !animated.value) return
      measureDecode()
      for (const s of slots) s.pre.textContent = decode(s.head, dim)
    })
  })

  onBeforeUnmount(() => {
    alive = false
    buildId++
    stop()
    cancelAnimationFrame(resizeRaf)
    clearTimeout(suppressTimer)
    for (const off of cleanups) off()
    cleanups.length = 0
  })

  return {
    /** false on the server, without JS and with reduced motion: the static row. */
    animated,
    /** Sets of cards to render; clones (every set after the first) are hidden from assistive tech. */
    copies,
    paused,
    dragging,
    /** Live-region text: navigation and copy announcements. */
    status,
    prev: () => nav(-1),
    next: () => nav(1),
    togglePause: () => { paused.value = !paused.value },
    say,
  }
}
