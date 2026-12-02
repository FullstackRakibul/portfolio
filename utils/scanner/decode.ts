// The machine-readable side of a certificate: its own credential data as a payload, padded with
// signature-like filler that re-scrambles. Plain TS, no Vue. Scanner effect inspired by evervault.com
import type { Certification } from '~/data/certifications'

export interface DecodeDim { cols: number; rows: number }

const HEX = '0123456789abcdef'
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const rs = (set: string, n: number) => {
  let o = ''
  for (let i = 0; i < n; i++) o += set[(Math.random() * set.length) | 0]
  return o
}
const FILL: Array<() => string> = [
  () => `sha256:${rs(HEX, 64)}`,
  () => `sig=${rs(B64, 43)}=`,
  () => `0x${rs(HEX, 8)}`,
  () => `nonce:${rs(HEX, 12)}`,
  () => `verify(${rs(HEX, 6)}) => true;`,
  () => `{"ok":true,"ts":${Date.now()}}`,
  () => `chain[${(Math.random() * 64) | 0}]=${rs(HEX, 10)}`,
  () => `kid:"${rs(HEX, 4)}-${rs(HEX, 4)}"`,
]

/** The stable head of the payload, built from the credential itself. */
export function payload(c: Certification): string {
  const body = JSON.stringify({ id: c.credentialId, issuer: c.issuer, title: c.title, issued: c.issued, skills: c.skills, status: 'verified', alg: 'ed25519' })
  return `// verify credential ${c.credentialId} (${c.issuer.toLowerCase()}, ${c.issued}) ${body}`
}

/** The head plus fresh filler, wrapped to the card's grid of characters. */
export function decode(head: string, { cols, rows }: DecodeDim): string {
  const total = cols * rows
  let s = head
  while (s.length < total) s += ' ' + FILL[(Math.random() * FILL.length) | 0]()
  let out = ''
  for (let r = 0; r < rows; r++) out += s.slice(r * cols, (r + 1) * cols) + (r < rows - 1 ? '\n' : '')
  return out
}

/** Columns and rows that fill a w x h card, from the measured width of one character. */
export function decodeMetrics(w: number, h: number, font: string, lineHeight = 13): DecodeDim {
  const ctx = document.createElement('canvas').getContext('2d')
  let cw = 6.6
  if (ctx) {
    ctx.font = font
    cw = ctx.measureText('M').width || cw
  }
  return { cols: Math.ceil(w / cw) + 1, rows: Math.ceil(h / lineHeight) }
}
