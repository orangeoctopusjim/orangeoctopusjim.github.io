import './style.css'
import waveUrl from './assets/wave.svg'
import starUrl from './assets/star.svg'

// Positions and sizes are in design units: Figma px within the 665 × 333
// cluster from the "website_elements" frame. The .sea element is a size
// container, so one unit is rendered as UNIT cqw and everything scales with it.
const SEA_WIDTH = 665
const UNIT = 100 / SEA_WIDTH

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

const WAVE = { src: waveUrl, w: 76.87, h: 29.42 }
const STAR = { src: starUrl, w: 102, h: 47 }

// The star is mostly empty space around its thin arms, so its hit area is a
// cross of two bars rather than its full bounding box.
const STAR_HITBOX: Rect[] = [
  { x: 0, y: 19.5, w: 102, h: 8 },
  { x: 45, y: 0, w: 12, h: 47 },
]

const params = {
  waveCount: 20,
  waveLifeMin: 1.1, // seconds
  waveLifeMax: 2.7, // seconds
  waveSpeed: 26.8, // units per second
  waveAngle: 26.6, // degrees above due left
  waveGap: 9, // minimum space between waves, in units
  starRate: 16, // spawn attempts per second
  starLifeMin: 0.6, // seconds
  starLifeMax: 1.2, // seconds
  // Photosensitivity limit: at most this many stars appear in any one-second
  // window (WCAG 2.3.1 allows no more than three flashes per second).
  starMaxPerSecond: 3,
  starAttack: 0.14, // seconds for a star to grow from nothing to full size
  starRelease: 0.14, // seconds for a star to shrink from full size to nothing before it goes
  starGap: 6, // minimum space between a star and anything else, in units
  // Spawn ellipses. Centres are in units from the cluster's top-left.
  waveRegionWidth: 1000,
  waveRegionHeight: 405,
  waveRegionCenterX: 325,
  waveRegionCenterY: 271,
  starRegionWidth: 688,
  starRegionHeight: 161,
  starRegionCenterX: 324,
  starRegionCenterY: 217.5,
  spawnTries: 20, // random positions tried per spawn before giving up for this frame
}

// The original static arrangement, shown when the user prefers reduced motion.
const STATIC_LAYOUT: { kind: 'wave' | 'star'; x: number; y: number }[] = [
  { kind: 'wave', x: 211, y: 0 },
  { kind: 'wave', x: 512, y: 15 },
  { kind: 'wave', x: 78, y: 49 },
  { kind: 'wave', x: 396, y: 51 },
  { kind: 'wave', x: 292, y: 78 },
  { kind: 'wave', x: 502, y: 88 },
  { kind: 'wave', x: 124, y: 114 },
  { kind: 'wave', x: 577, y: 117 },
  { kind: 'wave', x: 0, y: 121 },
  { kind: 'wave', x: 335, y: 133 },
  { kind: 'wave', x: 211, y: 157 },
  { kind: 'wave', x: 418, y: 179 },
  { kind: 'wave', x: 57, y: 180 },
  { kind: 'wave', x: 292, y: 204 },
  { kind: 'wave', x: 588, y: 215 },
  { kind: 'wave', x: 463, y: 235 },
  { kind: 'wave', x: 33, y: 251 },
  { kind: 'wave', x: 181, y: 255 },
  { kind: 'wave', x: 343, y: 303 },
  { kind: 'star', x: 312.8, y: 12.3 },
  { kind: 'star', x: 158.8, y: 63.3 },
  { kind: 'star', x: 416.8, y: 105.3 },
  { kind: 'star', x: 531.8, y: 167.3 },
  { kind: 'star', x: 124.8, y: 181.3 },
  { kind: 'star', x: 315.8, y: 237.3 },
]

/** A wave or star on screen. (x, y) is its current top-left corner. */
interface Sprite {
  el: HTMLImageElement
  x: number
  y: number
  born: number
  dies: number
}

const sea = document.querySelector<HTMLElement>('.sea')!
const waves: Sprite[] = []
const stars: Sprite[] = []
/** When recent stars appeared, for the per-second limit. */
const starStarts: number[] = []

/** Random value between two bounds, in either order. */
const random = (a: number, b: number) => a + Math.random() * (b - a)

function waveVelocity() {
  const angle = (params.waveAngle * Math.PI) / 180
  return { x: -params.waveSpeed * Math.cos(angle), y: -params.waveSpeed * Math.sin(angle) }
}

function createImg(sprite: typeof WAVE): HTMLImageElement {
  const img = document.createElement('img')
  img.src = sprite.src
  img.alt = ''
  img.width = Math.round(sprite.w)
  img.height = Math.round(sprite.h)
  img.style.width = `${sprite.w * UNIT}cqw`
  sea.append(img)
  return img
}

function place(el: HTMLElement, x: number, y: number) {
  el.style.translate = `${x * UNIT}cqw ${y * UNIT}cqw`
}

interface Ellipse {
  cx: number
  cy: number
  width: number
  height: number
}

const waveRegion = (): Ellipse => ({
  cx: params.waveRegionCenterX,
  cy: params.waveRegionCenterY,
  width: params.waveRegionWidth,
  height: params.waveRegionHeight,
})

const starRegion = (): Ellipse => ({
  cx: params.starRegionCenterX,
  cy: params.starRegionCenterY,
  width: params.starRegionWidth,
  height: params.starRegionHeight,
})

/**
 * Top-left corner for a w × h box whose centre is uniformly random inside the
 * region. The ellipse is shrunk by the box's size so the box stays inside it.
 */
function randomPositionInEllipse(w: number, h: number, region: Ellipse) {
  const r = Math.sqrt(Math.random())
  const angle = Math.random() * 2 * Math.PI
  const rx = Math.max(0, region.width - w) / 2
  const ry = Math.max(0, region.height - h) / 2
  const cx = region.cx + r * Math.cos(angle) * rx
  const cy = region.cy + r * Math.sin(angle) * ry
  return { x: cx - w / 2, y: cy - h / 2 }
}

function overlaps(a: Rect, b: Rect, gap: number) {
  return (
    a.x < b.x + b.w + gap &&
    b.x < a.x + a.w + gap &&
    a.y < b.y + b.h + gap &&
    b.y < a.y + a.h + gap
  )
}

/** Bounding box of the area a wave at (x, y) sweeps through over the next `duration` seconds. */
function waveSweep(wave: Pick<Sprite, 'x' | 'y'>, duration: number): Rect {
  const v = waveVelocity()
  const endX = wave.x + v.x * duration
  const endY = wave.y + v.y * duration
  const x = Math.min(wave.x, endX)
  const y = Math.min(wave.y, endY)
  return {
    x,
    y,
    w: Math.max(wave.x, endX) + WAVE.w - x,
    h: Math.max(wave.y, endY) + WAVE.h - y,
  }
}

function starHits(star: Pick<Sprite, 'x' | 'y'>, rect: Rect) {
  return STAR_HITBOX.some((bar) =>
    overlaps({ ...bar, x: star.x + bar.x, y: star.y + bar.y }, rect, params.starGap),
  )
}

/**
 * Adds a wave somewhere free. Waves all share one velocity, so a wave that
 * starts clear of the others stays clear of them for its whole life.
 * With `midLife`, the wave starts partway through its life (used to fill the
 * scene on load).
 */
function spawnWave(now: number, midLife = false): boolean {
  const life = random(params.waveLifeMin, params.waveLifeMax)
  const born = midLife ? now - Math.random() * life : now
  const dies = born + life

  for (let i = 0; i < params.spawnTries; i++) {
    const pos = randomPositionInEllipse(WAVE.w, WAVE.h, waveRegion())
    const rect = { ...pos, w: WAVE.w, h: WAVE.h }
    if (waves.some((w) => overlaps({ x: w.x, y: w.y, w: WAVE.w, h: WAVE.h }, rect, params.waveGap))) continue
    if (stars.some((s) => starHits(s, waveSweep(pos, Math.min(dies, s.dies) - now)))) continue

    const el = createImg(WAVE)
    el.className = 'wave'
    place(el, pos.x, pos.y)
    waves.push({ el, ...pos, born, dies })
    return true
  }
  return false
}

/** Adds a star somewhere no wave will pass through during its life. */
function spawnStar(now: number): boolean {
  const dies = now + random(params.starLifeMin, params.starLifeMax)

  for (let i = 0; i < params.spawnTries; i++) {
    const pos = randomPositionInEllipse(STAR.w, STAR.h, starRegion())
    const box = { ...pos, w: STAR.w, h: STAR.h }
    if (stars.some((s) => overlaps({ x: s.x, y: s.y, w: STAR.w, h: STAR.h }, box, params.starGap))) continue
    if (waves.some((w) => starHits(pos, waveSweep(w, Math.min(dies, w.dies) - now)))) continue

    const el = createImg(STAR)
    el.className = 'star'
    place(el, pos.x, pos.y)
    el.style.scale = '0'
    stars.push({ el, ...pos, born: now, dies })
    return true
  }
  return false
}

function removeDead(sprites: Sprite[], now: number) {
  for (let i = sprites.length - 1; i >= 0; i--) {
    if (sprites[i].dies <= now) {
      sprites[i].el.remove()
      sprites.splice(i, 1)
    }
  }
}

function moveWaves(dt: number) {
  const v = waveVelocity()
  for (const wave of waves) {
    wave.x += v.x * dt
    wave.y += v.y * dt
    place(wave.el, wave.x, wave.y)
  }
}

/** 0 → 1 over `duration` seconds as `elapsed` grows, easing out. */
const easeIn = (elapsed: number, duration: number) =>
  duration > 0 ? 1 - (1 - Math.min(1, elapsed / duration)) ** 3 : 1

/**
 * Sizes each star: it grows in over the attack time and shrinks out over the
 * release time (the attack curve mirrored), whichever is smaller.
 */
function sizeStars(now: number) {
  for (const star of stars) {
    const grow = easeIn(now - star.born, params.starAttack)
    const shrink = easeIn(star.dies - now, params.starRelease)
    star.el.style.scale = String(Math.min(grow, shrink))
  }
}

function animate() {
  let clock = 0
  let lastFrame: number | undefined
  let nextStar = 0

  for (let i = 0; i < params.waveCount; i++) spawnWave(clock, true)

  const frame = (ms: number) => {
    // Cap the step so returning to a background tab doesn't jump ahead.
    const dt = lastFrame === undefined ? 0 : Math.min((ms - lastFrame) / 1000, 0.1)
    lastFrame = ms
    clock += dt

    moveWaves(dt)
    removeDead(waves, clock)
    removeDead(stars, clock)
    sizeStars(clock)

    while (waves.length < params.waveCount && spawnWave(clock)) {
      // keep filling until the scene is full or there's no room this frame
    }
    while (starStarts.length > 0 && starStarts[0] <= clock - 1) starStarts.shift()
    while (nextStar <= clock) {
      if (starStarts.length < params.starMaxPerSecond && spawnStar(clock)) starStarts.push(clock)
      nextStar += -Math.log(1 - Math.random()) / params.starRate
    }

    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

function showStatic() {
  for (const { kind, x, y } of STATIC_LAYOUT) {
    const el = createImg(kind === 'wave' ? WAVE : STAR)
    el.className = kind
    place(el, x, y)
  }
}

if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  showStatic()
} else {
  animate()
}
