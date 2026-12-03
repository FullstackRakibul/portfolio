// A soft paper sound for a page turn, made on the spot with Web Audio (a short burst of filtered noise), so
// there is no sound file to download. One AudioContext, created on the first turn: turns come from a key, a
// tap or a swipe, which is the user gesture browsers ask for before they play sound.
let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null

export function usePageSound() {
  function play() {
    const Ctx = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    ctx ??= new Ctx()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    if (!noise) {
      noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.09), ctx.sampleRate)
      const d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = noise
    // Paper is a hiss with its body in the upper middle, sliding down as the sheet settles.
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = 0.7
    band.frequency.setValueAtTime(3200, t)
    band.frequency.exponentialRampToValueAtTime(1400, t + 0.08)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085)
    src.connect(band).connect(gain).connect(ctx.destination)
    src.start(t)
    src.stop(t + 0.09)
  }
  return { play }
}
