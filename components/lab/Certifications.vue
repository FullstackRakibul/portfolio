<template>
  <section id="certifications" ref="root" v-reveal class="certs lab-section" aria-labelledby="cert-h">
    <div class="head lab-wrap">
      <div class="lede">
        <h2 id="cert-h" class="lab-heading" data-reveal>Licenses & certifications</h2>
        <p class="intro" data-reveal>{{ intro }}</p>
      </div>
      <div class="ctrl" role="group" aria-label="Certificate carousel" data-reveal>
        <UiButton variant="outline" size="icon-lg" shape="circle" aria-label="Previous certificate" @click="prev">
          <template #leading><LucideChevronLeft aria-hidden="true" /></template>
        </UiButton>
        <UiButton v-if="animated" variant="outline" size="lg" shape="pill" class="toggle" @click="togglePause">
          <template #leading>
            <LucidePlay v-if="paused" aria-hidden="true" />
            <LucidePause v-else aria-hidden="true" />
          </template>
          {{ paused ? 'Play' : 'Pause' }}
        </UiButton>
        <UiButton variant="outline" size="icon-lg" shape="circle" aria-label="Next certificate" @click="next">
          <template #leading><LucideChevronRight aria-hidden="true" /></template>
        </UiButton>
      </div>
    </div>

    <!-- Revealed as one block, opacity only: the scanner owns each card's transform. -->
    <div
      ref="stage" class="stage" :class="{ static: !animated, dragging }"
      role="region" aria-roledescription="carousel" aria-label="Certifications" data-reveal
    >
      <canvas v-if="animated" ref="fieldCv" class="field" aria-hidden="true" />
      <ul ref="track" class="track">
        <template v-for="k in copies" :key="k">
          <li
            v-for="(c, i) in CERTIFICATIONS" :key="`${k}-${c.credentialId}`"
            class="slot" :aria-hidden="k > 1 || undefined"
          >
            <article
              class="face" :style="{ '--h': HUES[i % HUES.length] }"
              :aria-labelledby="k === 1 ? `cert-t-${i}` : undefined"
              :data-cursor-label="c.url ? 'Verify' : undefined"
            >
              <div class="top">
                <span class="mark" aria-hidden="true">A\</span>
                <span class="issuer lab-mono">{{ c.issuer }}</span>
                <span class="lab-pill"><time :datetime="c.issued">{{ monthLabel(c.issued) }}</time></span>
              </div>
              <h3 :id="k === 1 ? `cert-t-${i}` : undefined">{{ c.title }}</h3>
              <ul class="lab-tags" :aria-label="`Skills, ${c.title}`">
                <li v-for="s in c.skills" :key="s">{{ s }}</li>
              </ul>
              <span class="spacer" aria-hidden="true" />
              <div class="foot lab-card-foot">
                <p class="cid">
                  <span class="sr-only">Credential ID </span>
                  <code>{{ c.credentialId }}</code>
                </p>
                <UiButton
                  variant="ghost" size="sm" class="copy" :class="{ done: copied === c.credentialId }"
                  :aria-label="`Copy credential ID ${c.credentialId}`" :tabindex="k > 1 ? -1 : undefined"
                  @click="copy(c.credentialId, $event)"
                >
                  <template #leading>
                    <LucideCheck v-if="copied === c.credentialId" aria-hidden="true" />
                    <LucideCopy v-else aria-hidden="true" />
                  </template>
                  <span aria-hidden="true">{{ copied === c.credentialId ? 'Copied' : 'Copy' }}</span>
                </UiButton>
                <a
                  v-if="c.url" class="show lab-link" :href="c.url" target="_blank" rel="noopener"
                  :tabindex="k > 1 ? -1 : undefined"
                >
                  Show credential<span class="sr-only"> (opens in a new tab)</span>
                </a>
              </div>
            </article>
            <!-- The machine-readable side, shown left of the beam; filled by the scanner. -->
            <div v-if="animated" class="code" aria-hidden="true"><pre class="ascii" /></div>
            <div v-if="animated" class="flash" aria-hidden="true" />
          </li>
        </template>
      </ul>
      <canvas v-if="animated" ref="beamCv" class="beam" aria-hidden="true" />
    </div>

    <p class="sr-only" role="status" aria-live="polite">{{ status }}</p>
  </section>
</template>

<script setup lang="ts">
// Licenses & certifications as a scanner: cards drift through a light beam and decode into their
// credential data (composables/useCertScanner.ts). Scanner effect inspired by evervault.com
import { CERTIFICATIONS } from '~/data/certifications'
import { monthLabel } from '~/data/experience'

/** Card hues, one per certificate in turn: restrained blues and violets around the beam. */
const HUES = [252, 222, 278, 204, 300, 238]

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']
const years = [...new Set(CERTIFICATIONS.map(c => c.issued.slice(0, 4)))].sort()
const issuers = [...new Set(CERTIFICATIONS.map(c => c.issuer))]
const intro = `${WORDS[CERTIFICATIONS.length] ?? CERTIFICATIONS.length} courses from ${issuers.join(' and ')}, completed in ${years.join(' and ')}: the Claude API, the Model Context Protocol, Claude Code and Cowork, and AI fluency.`

const root = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const fieldCv = ref<HTMLCanvasElement | null>(null)
const beamCv = ref<HTMLCanvasElement | null>(null)

const { animated, copies, paused, dragging, status, prev, next, togglePause, say } = useCertScanner(CERTIFICATIONS, {
  root, stage, track, field: fieldCv, beam: beamCv,
})

const copied = ref('')
let timer = 0
const copy = async (id: string, e: MouseEvent) => {
  const foot = (e.currentTarget as HTMLElement | null)?.closest('.foot')
  try {
    await navigator.clipboard.writeText(id)
  } catch {
    // Older browsers and insecure origins: select the text so it can be copied by hand.
    const code = foot?.querySelector('code')
    if (code) getSelection()?.selectAllChildren(code)
    return
  }
  copied.value = id
  say(`Credential ID ${id} copied`)
  clearTimeout(timer)
  timer = window.setTimeout(() => { copied.value = '' }, 2000)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
/* ---------- head: title and intro on the left, controls on the right ---------- */
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--s-5) var(--s-6);
  margin-bottom: var(--s-7);
}
.lede { max-width: 60ch; }
.lede h2 { max-width: 16ch; }
.intro { margin-top: var(--s-4); max-width: 52ch; }
.ctrl { display: flex; gap: var(--s-2); }

/* ---------- stage: full-bleed, clips horizontally ---------- */
.stage {
  --card-w: 420px;
  --card-h: 264px;
  --card-gap: 60px;
  --card-radius: 15px;
  /* The tokens the card parts read (lab-pill, lab-tags, lab-link, UiButton, focus rings) are remapped
     to the scanner's, which follow the theme (lab.css). */
  --foreground: var(--scanner-fg);
  --muted-foreground: var(--scanner-muted);
  --muted: var(--scanner-tint);
  --border: var(--scanner-line);
  --ring: var(--scanner-accent);
  --primary: var(--scanner-accent);

  position: relative;
  height: calc(var(--card-h) + 140px);
  background: var(--scanner-bg);
  color: var(--foreground);
  overflow: hidden;
  overflow: clip;
  touch-action: pan-y;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
}
/* Reveal as one block with opacity only (lab.css also moves [data-reveal] up). */
.stage[data-reveal] { transform: none; }
.stage.dragging { cursor: grabbing; }
.stage canvas {
  position: absolute;
  left: 0;
  top: 50%;
  width: 100%;
  transform: translateY(-50%);
  pointer-events: none;
}
.field { z-index: 0; height: var(--card-h); }
.beam { z-index: 15; height: calc(var(--card-h) + 50px); }
.track { position: absolute; inset: 0; z-index: 2; margin: 0; padding: 0; list-style: none; }
.slot {
  position: absolute;
  left: 0;
  top: 50%;
  width: var(--card-w);
  height: var(--card-h);
  margin-top: calc(var(--card-h) / -2);
  will-change: transform;
}

/* ---------- card face: the human-readable side ---------- */
.face {
  --h: 252;
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  padding: 20px 22px;
  border-radius: var(--card-radius);
  overflow: hidden;
  clip-path: inset(0 0 0 var(--clip-right, 0%));
  /* taste-skill-ignore: the brief's card face, a base with two washes of the card's hue */
  background:
    radial-gradient(130% 100% at 100% 0%, hsl(var(--h) 75% 55% / calc(0.38 * var(--scanner-wash))), transparent 55%), /* taste-skill-ignore: card hue wash */
    radial-gradient(90% 80% at 0% 100%, hsl(calc(var(--h) + 35) 70% 40% / calc(0.22 * var(--scanner-wash))), transparent 60%), /* taste-skill-ignore: card hue wash */
    linear-gradient(155deg, var(--scanner-card-a) 0%, var(--scanner-card-b) 100%); /* taste-skill-ignore: card base */
  border: 1px solid var(--scanner-line); /* taste-skill-ignore: card edge on the band */
  box-shadow: var(--scanner-shadow); /* taste-skill-ignore: cards float over the beam */
}
.top { display: flex; align-items: center; gap: var(--s-3); }
/* Issuer mark: Anthropic's "A\" set in type on a neutral tile. */
.mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 9px;
  background: var(--scanner-tint);
  color: var(--foreground);
  font: 700 14px / 1 var(--font-text);
  letter-spacing: -0.02em;
}
.issuer { font-size: 12px; }
.top .lab-pill { margin-left: auto; background: var(--scanner-pill); }
.face h3 {
  margin-top: var(--s-4);
  font: 600 19px / 1.3 var(--font-text);
  letter-spacing: -0.01em;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
/* One row of skills; the rest are cut, not wrapped. */
.face .lab-tags { margin-top: var(--s-3); max-height: 26px; overflow: hidden; }
.spacer { flex: 1; min-height: 10px; }
.foot { display: flex; align-items: center; gap: var(--s-3); padding-top: var(--s-3); }
.cid { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
code {
  font: 500 12.5px / 1 var(--font-mono); /* taste-skill-ignore: credential IDs are codes */
  letter-spacing: 0.06em;
  color: var(--muted-foreground);
  user-select: all;
  -webkit-user-select: all;
}
.foot .copy { margin-left: auto; margin-right: -8px; color: var(--scanner-fg-2); }
.foot .copy:hover { color: var(--foreground); }
.foot .copy.done { color: var(--scanner-ok); }
.show { flex: none; font-size: 14px; white-space: nowrap; }

/* ---------- decode layer: the machine-readable side, revealed left of the beam ---------- */
.code {
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: var(--card-radius);
  overflow: hidden;
  pointer-events: none;
  clip-path: inset(0 calc(100% - var(--clip-left, 0%)) 0 0);
}
.ascii {
  position: absolute;
  inset: 0;
  margin: 0;
  color: var(--scanner-ascii);
  font: 11px / 13px var(--font-mono); /* taste-skill-ignore: the decoded payload is code */
  white-space: pre;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to right, #000 0%, rgb(0 0 0 / 0.8) 30%, rgb(0 0 0 / 0.6) 50%, rgb(0 0 0 / 0.4) 80%, rgb(0 0 0 / 0.2) 100%); /* taste-skill-ignore: decode fade */
  mask-image: linear-gradient(to right, #000 0%, rgb(0 0 0 / 0.8) 30%, rgb(0 0 0 / 0.6) 50%, rgb(0 0 0 / 0.4) 80%, rgb(0 0 0 / 0.2) 100%); /* taste-skill-ignore: decode fade */
  animation: glitch 0.1s infinite linear alternate-reverse;
}
@keyframes glitch {
  0% { opacity: 1; }
  15% { opacity: 0.9; }
  16% { opacity: 1; }
  49% { opacity: 0.8; }
  50% { opacity: 1; }
  99% { opacity: 0.9; }
  100% { opacity: 1; }
}
/* Played by the scanner (Web Animations) the first time a card touches the beam. */
.flash {
  position: absolute;
  inset: 0;
  z-index: 5;
  border-radius: var(--card-radius);
  background: linear-gradient(90deg, transparent, rgb(var(--scanner-flash) / 0.4), transparent); /* taste-skill-ignore: the scan sweep */
  opacity: 0;
  pointer-events: none;
}

@media (max-width: 640px) {
  .stage { --card-w: 316px; --card-h: 220px; --card-gap: 32px; }
  .face { padding: var(--s-4); }
  .face h3 { margin-top: var(--s-3); font-size: 16px; }
  .face .lab-tags { margin-top: 10px; }
  .mark { width: 28px; height: 28px; border-radius: 8px; font-size: 12px; }
  .show { font-size: 13px; }
  /* Icon-only Copy; its aria-label stays. */
  .copy :deep(.ui-btn__label) { display: none; }
}

/* ---------- static row: server HTML, no JS, reduced motion ---------- */
.stage.static {
  height: auto;
  overflow: visible;
  touch-action: auto;
  cursor: auto;
  user-select: auto;
  -webkit-user-select: auto;
}
.stage.static .track {
  --edge: max(var(--margin), (100% - var(--max)) / 2);
  position: relative;
  inset: auto;
  display: flex;
  gap: 20px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding: var(--s-6) var(--edge);
  scroll-padding-inline: var(--edge);
}
.stage.static .slot {
  position: relative;
  top: auto;
  left: auto;
  flex: none;
  margin: 0;
  transform: none !important;
  scroll-snap-align: start;
}
.stage.static .face { clip-path: none; }
</style>

<style>
/* Without JS there is no carousel to step. */
html:not(.js) #certifications .ctrl { display: none; }
</style>
