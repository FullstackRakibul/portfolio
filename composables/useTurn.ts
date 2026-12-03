// The page turn: the one move in the reader. Two leaves (the spread on screen and the one turned to, both
// already drawn) are animated with the Web Animations API, transform and opacity only.
//   slide  the old page eases 2% the way it goes and fades while the new one settles in (220ms)
//   paper  in a two-page spread, the turning page swings over the spine (rotateY, 420ms) with shading
//          that follows its angle; a single page lifts and slides off with the same moving shadow
//   fade   reduced motion, and jumps to a far page: a 120ms crossfade
// A turn can be scrubbed (a finger dragging the page), played on to the end, or sent back. Starting a new turn
// finishes the running one at once; turns never queue.
export type TurnKind = 'slide' | 'paper' | 'fade'

export interface TurnParts {
  /** The leaf on screen now, and the leaf turned to (both in the same place, one over the other). */
  out: HTMLElement
  into: HTMLElement
  /** 1 forward, -1 back. */
  dir: 1 | -1
  kind: TurnKind
  /** Driven by a finger: an even pace, so the page stays under it. */
  drag?: boolean
}

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)' // --ease-out
const MS: Record<TurnKind, number> = { slide: 220, paper: 420, fade: 120 }
const SHADE = 0.32

interface Running { anims: Animation[]; cleanup: () => void; done: ((now?: boolean) => void) | null; target: string }

export function useTurn() {
  let running: Running | null = null

  /** Builds a turn, paused at its start. `target` names the leaf it turns to. */
  function prepare(p: TurnParts, target: string) {
    finish()
    const { anims, cleanup } = build(p)
    const r: Running = { anims, cleanup, done: null, target }
    running = r
    for (const a of anims) a.pause()

    const end = (after: () => void, now = false) => {
      if (running !== r) return
      running = null
      r.done = null
      after()
      const release = () => { for (const a of anims) a.cancel(); cleanup() }
      // Hold the last frame until the leaves have taken their new places, then let go. Cut short by a new
      // turn, let go at once: that turn may move the same leaves.
      if (now) release()
      else nextTick(release)
    }
    return {
      /** 0–1: how far the page has turned (under a finger). */
      seek(progress: number) {
        const t = Math.min(1, Math.max(0, progress)) * MS[p.kind]
        for (const a of anims) a.currentTime = t
      },
      /** Turns the rest of the way; `then` runs as the new leaf takes over (or at once if finished early). */
      play(then: () => void) {
        r.done = now => end(then, now)
        for (const a of anims) { a.playbackRate = 1; a.play() }
        anims[0]?.finished.then(() => r.done?.()).catch(() => {})
      },
      /** Springs back to where it started. */
      back(then: () => void) {
        r.done = now => end(then, now)
        for (const a of anims) { a.playbackRate = -1.4; a.play() }
        anims[0]?.finished.then(() => r.done?.()).catch(() => {})
      },
    }
  }

  /** Ends the running turn now, at its end (or start, if it was springing back). */
  function finish() {
    const r = running
    if (!r) return
    for (const a of r.anims) a.finish()
    if (r.done) r.done(true)
    else { running = null; for (const a of r.anims) a.cancel(); r.cleanup() }
  }

  /** The leaf the running turn is heading to, if any. */
  const target = () => running?.target ?? ''

  return { prepare, finish, target }
}

function timing(p: TurnParts): KeyframeAnimationOptions {
  return { duration: MS[p.kind], easing: p.drag ? 'linear' : EASE, fill: 'both' }
}

function build(p: TurnParts): { anims: Animation[]; cleanup: () => void } {
  const { out, into, dir, kind } = p
  const t = timing(p)
  // Both leaves are on screen for the turn (a waiting leaf is otherwise hidden).
  const lift = (el: HTMLElement, z: number) => {
    el.style.zIndex = String(z)
    el.style.visibility = 'visible'
    el.style.willChange = 'transform, opacity'
  }
  lift(out, 2)
  lift(into, 1)
  const reset = () => {
    for (const el of [out, into]) { el.style.zIndex = ''; el.style.visibility = ''; el.style.willChange = ''; el.style.clipPath = '' }
  }

  if (kind === 'fade') {
    return {
      anims: [out.animate([{ opacity: 1 }, { opacity: 0 }], t), into.animate([{ opacity: 0 }, { opacity: 1 }], t)],
      cleanup: reset,
    }
  }

  if (kind === 'slide') {
    // Under a finger the pages move side by side with it, like a strip; on its own the old page only eases
    // 2% the way it goes and fades as the new one settles in.
    const anims = p.drag
      ? [
          out.animate([{ transform: 'none' }, { transform: `translateX(${-dir * 104}%)` }], t),
          into.animate([{ transform: `translateX(${dir * 104}%)` }, { transform: 'none' }], t),
        ]
      : [
          out.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-dir * 2}%)` }], t),
          into.animate([{ opacity: 0, transform: `translateX(${dir * 2}%)` }, { opacity: 1, transform: 'none' }], t),
        ]
    return { anims, cleanup: reset }
  }

  const outPages = out.querySelectorAll<HTMLElement>('.pg')
  const intoPages = into.querySelectorAll<HTMLElement>('.pg')
  if (outPages.length === 2 && intoPages.length === 2) return flipSpread(p, t, outPages, intoPages, reset)

  // A single page lifts and slides off over the next (forward), or the previous slides back on over it.
  const moving = dir > 0 ? out : into
  const still = dir > 0 ? into : out
  moving.style.zIndex = '2'
  still.style.zIndex = '1'
  const away = [{ transform: 'none' }, { transform: 'translateX(-104%) rotateY(8deg)' }]
  const shadeOf = (el: HTMLElement) => el.querySelector<HTMLElement>('.shade')!
  return {
    anims: [
      moving.animate(dir > 0 ? away : [...away].reverse(), t),
      shadeOf(still).animate(dir > 0 ? [{ opacity: SHADE }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: SHADE }], t),
      shadeOf(moving).animate(dir > 0 ? [{ opacity: 0 }, { opacity: SHADE }] : [{ opacity: SHADE }, { opacity: 0 }], t),
    ],
    cleanup: reset,
  }
}

/** Two-page spread: the turning page is copied onto a sheet with two faces that swings over the spine. */
function flipSpread(p: TurnParts, t: KeyframeAnimationOptions, outPages: NodeListOf<HTMLElement>, intoPages: NodeListOf<HTMLElement>, reset: () => void) {
  const { out, into, dir } = p
  const turning = dir > 0 ? outPages[1] : outPages[0] // its front: the page that lifts
  const landing = dir > 0 ? intoPages[0] : intoPages[1] // its back: the page that lands on the other side
  // The old spread stays on the side the sheet has not reached; the new one shows where it has left.
  out.style.clipPath = dir > 0 ? 'inset(0 50% 0 0)' : 'inset(0 0 0 50%)'
  into.style.clipPath = dir > 0 ? 'inset(0 0 0 50%)' : 'inset(0 50% 0 0)'

  const sheet = document.createElement('div')
  sheet.className = 'flip'
  sheet.setAttribute('aria-hidden', 'true')
  Object.assign(sheet.style, {
    // In the stack beside the leaves (a leaf is clipped to half during the turn), over the turning page.
    left: `${out.offsetLeft + turning.offsetLeft}px`, top: `${out.offsetTop + turning.offsetTop}px`,
    width: `${turning.offsetWidth}px`, height: `${turning.offsetHeight}px`,
    transformOrigin: dir > 0 ? 'left center' : 'right center',
  })
  sheet.append(face(turning, false), face(landing, true))
  out.parentElement!.append(sheet)

  const [front, back] = sheet.querySelectorAll<HTMLElement>('.flip-shade')
  const angle = -dir * 180
  return {
    anims: [
      sheet.animate([{ transform: 'perspective(1800px) rotateY(0deg)' }, { transform: `perspective(1800px) rotateY(${angle}deg)` }], t),
      front.animate([{ opacity: 0 }, { opacity: SHADE * 1.4, offset: 0.5 }, { opacity: SHADE * 1.4 }], t),
      back.animate([{ opacity: SHADE * 1.4 }, { opacity: SHADE * 1.4, offset: 0.5 }, { opacity: 0 }], t),
      into.querySelector<HTMLElement>('.shade')!.animate([{ opacity: SHADE }, { opacity: 0 }], t),
    ],
    cleanup: () => { sheet.remove(); reset() },
  }
}

/** One face of the turning sheet: a copy of a page's picture, on the page's own ground. */
function face(page: HTMLElement, isBack: boolean) {
  const el = document.createElement('div')
  el.className = isBack ? 'flip-face back' : 'flip-face'
  const src = page.querySelector('canvas')
  if (src?.width) {
    const c = document.createElement('canvas')
    c.width = src.width
    c.height = src.height
    c.style.width = src.style.width
    c.style.height = src.style.height
    c.getContext('2d')?.drawImage(src, 0, 0)
    el.append(c)
  }
  const shade = document.createElement('i')
  shade.className = 'flip-shade'
  el.append(shade)
  return el
}
