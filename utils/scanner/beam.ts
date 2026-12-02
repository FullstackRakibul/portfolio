// The scanner's light beam and its sparks. Values match the reference ParticleScanner, made frame-rate
// independent. Plain TS, no Vue. Scanner effect inspired by evervault.com
import { context2d, rf, sprite } from './field'

interface Spark {
  x: number; y: number; vx: number; vy: number; r: number
  a: number; a0: number; life: number; t: number; decay: number; ts: number; ta: number
}

interface Mode { int: number; max: number; fade: number }

const BASE: Mode = { int: 0.8, max: 800, fade: 60 }
const SCAN: Mode = { int: 1.8, max: 2500, fade: 35 }
const BAR_W = 3

/** The beam's three colours as r,g,b, and how they combine with the band. */
interface Palette { core: string; mid: string; outer: string; op: GlobalCompositeOperation }
// Dark: white-hot core in violet light, added onto the band. Light: added light vanishes on white,
// so the beam is painted in deeper violets instead.
const DARK: Palette = { core: '255,255,255', mid: '196,181,253', outer: '139,92,246', op: 'lighter' }
const LIGHT: Palette = { core: '109,40,217', mid: '139,92,246', outer: '167,139,250', op: 'source-over' }

export class Beam {
  private readonly ctx: CanvasRenderingContext2D
  private readonly sprites = {
    dark: sprite(16, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(196,181,253,.8)'], [0.7, 'rgba(139,92,246,.4)'], [1, 'rgba(0,0,0,0)']]),
    light: sprite(16, [[0, 'rgba(109,40,217,1)'], [0.3, 'rgba(139,92,246,.75)'], [0.7, 'rgba(167,139,250,.3)'], [1, 'rgba(167,139,250,0)']]),
  }
  private img = this.sprites.dark
  private pal = DARK
  private sparks: Spark[] = []
  private w = 0
  private h = 0
  private x = 0
  private scale = 1
  // Eased towards BASE or SCAN; glow runs 1 -> 3.5 while a card is crossing.
  private int = BASE.int
  private maxF = BASE.max
  private fade = BASE.fade
  private glow = 1

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = context2d(canvas)
  }

  setLight(light: boolean) {
    this.pal = light ? LIGHT : DARK
    this.img = light ? this.sprites.light : this.sprites.dark
  }

  /** x: the beam's position in CSS pixels; scale: spark budget (0.4 on small screens). */
  resize(w: number, h: number, dpr: number, x: number, scale: number) {
    this.w = w
    this.h = h
    this.x = x
    this.scale = scale
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.maxF = BASE.max * scale
    this.sparks = Array.from({ length: Math.round(this.maxF) }, () => this.make())
  }

  private make(): Spark {
    const ratio = this.int / BASE.int
    const sp = 1 + (ratio - 1) * 1.2
    const sz = 1 + (ratio - 1) * 0.7
    const a = rf(0.6, 1)
    return {
      x: this.x + rf(-BAR_W / 2, BAR_W / 2), y: rf(0, this.h),
      vx: rf(0.2, 1) * sp, vy: rf(-0.15, 0.15) * sp, r: rf(0.4, 1) * sz,
      a, a0: a, life: 1, t: 0, decay: rf(0.005, 0.025) * (2 - ratio * 0.5),
      ts: rf(0.02, 0.08) * sp, ta: rf(0.1, 0.25),
    }
  }

  frame(dt: number, scanning: boolean) {
    const f = Math.min(3, dt * 60) // frames at 60 fps
    if (!f) return
    const k = 1 - Math.pow(0.95, f)
    const tgt = scanning ? SCAN : BASE
    this.int += (tgt.int - this.int) * k
    this.maxF += (tgt.max * this.scale - this.maxF) * k
    this.fade += (tgt.fade - this.fade) * k
    this.glow += ((scanning ? 3.5 : 1) - this.glow) * k

    const { ctx, w, h } = this
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, w, h)
    this.bar(scanning)

    ctx.globalCompositeOperation = this.pal.op
    const max = Math.floor(this.maxF)
    const list = this.sparks
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i]
      p.x += p.vx * f
      p.y += p.vy * f
      p.t += f
      p.a = p.a0 * p.life + Math.sin(p.t * p.ts) * p.ta
      p.life -= p.decay * f
      if (p.x > w + 10 || p.life <= 0) {
        if (list.length > max) { list[i] = list[list.length - 1]; list.pop() }
        else list[i] = this.make()
        continue
      }
      let fa = 1
      if (p.y < this.fade) fa = p.y / this.fade
      else if (p.y > h - this.fade) fa = (h - p.y) / this.fade
      const al = Math.max(0, Math.min(1, p.a * Math.max(0, Math.min(1, fa))))
      if (al <= 0) continue
      ctx.globalAlpha = al
      ctx.drawImage(this.img, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)
    }

    // Emission rises in steps with intensity, as in the reference.
    const ratio = this.int / BASE.int
    let e = Math.min(1, this.int)
    if (ratio > 1.1) e += Math.min(1, (ratio - 1) * 1.2)
    if (ratio > 1.3) e += Math.min(1, (ratio - 1.3) * 1.4)
    if (ratio > 1.5) e += Math.min(1, (ratio - 1.5) * 1.8)
    if (ratio > 2.0) e += Math.min(1, (ratio - 2.0) * 2.0)
    let born = Math.floor(e * f * this.scale + Math.random())
    while (born-- > 0 && list.length < max + 200) list.push(this.make())

    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  private bar(scanning: boolean) {
    const { ctx, h, x } = this
    const { core: c, mid, outer } = this.pal
    const g = this.glow
    const a = (v: number) => Math.min(1, v)
    const pill = (x0: number, wd: number, rad: number) => {
      ctx.beginPath()
      if (ctx.roundRect) ctx.roundRect(x0, 0, wd, h, rad)
      else ctx.rect(x0, 0, wd, h)
      ctx.fill()
    }
    const band = (half: number, mid: string, edge: string) => {
      const gr = ctx.createLinearGradient(x - half, 0, x + half, 0)
      gr.addColorStop(0, edge)
      gr.addColorStop(0.5, mid)
      gr.addColorStop(1, edge)
      return gr
    }
    ctx.globalCompositeOperation = this.pal.op

    const core = ctx.createLinearGradient(x - BAR_W / 2, 0, x + BAR_W / 2, 0)
    core.addColorStop(0, `rgba(${c},0)`)
    core.addColorStop(0.3, `rgba(${c},${a(0.9 * g)})`)
    core.addColorStop(0.5, `rgba(${c},${a(g)})`)
    core.addColorStop(0.7, `rgba(${c},${a(0.9 * g)})`)
    core.addColorStop(1, `rgba(${c},0)`)
    ctx.globalAlpha = 1
    ctx.fillStyle = core
    pill(x - BAR_W / 2, BAR_W, 15)

    ctx.globalAlpha = scanning ? 1 : 0.8
    ctx.fillStyle = band(BAR_W * 2, `rgba(${mid},${a(0.8 * g)})`, `rgba(${outer},0)`)
    pill(x - BAR_W * 2, BAR_W * 4, 25)

    ctx.globalAlpha = scanning ? 0.8 : 0.6
    ctx.fillStyle = band(BAR_W * 4, `rgba(${outer},${a(0.4 * g)})`, `rgba(${outer},0)`)
    pill(x - BAR_W * 4, BAR_W * 8, 35)

    if (scanning) {
      ctx.globalAlpha = 0.6
      ctx.fillStyle = band(BAR_W * 8, `rgba(${outer},0.2)`, `rgba(${outer},0)`)
      pill(x - BAR_W * 8, BAR_W * 16, 45)
    }

    // Fade the bar out at its top and bottom.
    const fz = this.fade
    const vg = ctx.createLinearGradient(0, 0, 0, h)
    vg.addColorStop(0, 'rgba(255,255,255,0)')
    vg.addColorStop(fz / h, 'rgba(255,255,255,1)')
    vg.addColorStop(1 - fz / h, 'rgba(255,255,255,1)')
    vg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.globalAlpha = 1
    ctx.fillStyle = vg
    ctx.fillRect(0, 0, this.w, h)
  }
}
