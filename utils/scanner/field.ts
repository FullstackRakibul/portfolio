// Background dust for the certifications scanner. The reference drew ~400 points with Three.js; this
// draws the same look on a 2D canvas. Plain TS, no Vue. Scanner effect inspired by evervault.com

/** A random number in [a, b). */
export const rf = (a: number, b: number) => a + Math.random() * (b - a)

/** A soft round sprite, drawn once and stamped with drawImage. */
export function sprite(size: number, stops: Array<[number, string]>): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const x = c.getContext('2d')
  if (!x) return c
  const h = size / 2
  const g = x.createRadialGradient(h, h, 0, h, h, h)
  for (const [o, col] of stops) g.addColorStop(o, col)
  x.fillStyle = g
  x.beginPath()
  x.arc(h, h, h, 0, Math.PI * 2)
  x.fill()
  return c
}

/** A 2D context, or an error the controller turns into the static row. */
export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  return ctx
}

interface Dot { x: number; y0: number; v: number; a: number; i: number }

export class Field {
  private readonly ctx: CanvasRenderingContext2D
  // Dark: glowing points added onto the band. Light: violet specks painted over white.
  private readonly dark = sprite(64, [[0.025, '#fff'], [0.1, 'hsl(217,61%,33%)'], [0.25, 'hsl(217,64%,6%)'], [1, 'rgba(0,0,0,0)']])
  private readonly pale = sprite(64, [[0.03, 'hsla(258,70%,50%,.9)'], [0.12, 'hsla(250,70%,65%,.35)'], [0.3, 'hsla(250,70%,75%,0)'], [1, 'rgba(255,255,255,0)']])
  private light = false
  private dots: Dot[] = []
  private w = 0
  private h = 0
  private t = 0

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = context2d(canvas)
  }

  setLight(light: boolean) {
    this.light = light
  }

  resize(w: number, h: number, dpr: number, count: number) {
    this.w = w
    this.h = h
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.dots = Array.from({ length: count }, (_, i) => ({ x: rf(-0.5, 1.5) * w, y0: Math.random() * h, v: rf(30, 90), a: rf(0.2, 1), i }))
  }

  frame(dt: number) {
    const { ctx, w, h } = this
    this.t += dt
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, w, h)
    ctx.globalCompositeOperation = this.light ? 'source-over' : 'lighter'
    const img = this.light ? this.pale : this.dark
    const fade = this.light ? 0.7 : 1
    for (const p of this.dots) {
      p.x += p.v * dt
      if (p.x > w + 100) { p.x = -100; p.y0 = Math.random() * h }
      const r = Math.random()
      if (r < 0.1) p.a = Math.max(0, p.a - 0.05)
      else if (r < 0.2) p.a = Math.min(1, p.a + 0.05)
      const y = p.y0 + Math.sin(this.t + p.i * 0.1) * 30
      ctx.globalAlpha = p.a * fade
      ctx.drawImage(img, p.x - 7.5, y - 7.5, 15, 15)
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
}
