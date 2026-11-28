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
  waveSpeed: 26.8, // units per second
  waveAngle: 26.6, // degrees above due left
  // The waves form a tiled grid. Each row is shifted sideways from the row
  // below it by waveRowShift, giving a staggered (brick) pattern.
  waveSpacingX: 110, // distance between neighbouring waves in a row, in units
  waveSpacingY: 48, // distance between rows, in units
  waveRowShift: 55, // in units
  waveAttack: 0.14, // seconds for a wave to grow from nothing to full size as it turns on
  waveRelease: 0.14, // seconds for a wave to shrink from full size to nothing as it turns off
  starRate: 4, // spawn attempts per second
  starLifeMin: 0.6, // seconds
  starLifeMax: 1.2, // seconds
  // Photosensitivity limit: at most this many stars appear in any one-second
  // window (WCAG 2.3.1 allows no more than three flashes per second).
  starMaxPerSecond: 3,
  starAttack: 0.14, // seconds for a star to grow from nothing to full size
  starRelease: 0.14, // seconds for a star to shrink from full size to nothing before it goes
  starGap: 6, // space kept clear around a star: other stars avoid it and waves turn off in it, in units
  // Ellipses that waves fill and stars spawn in. Centres are in units from the
  // cluster's top-left.
  waveRegionWidth: 1000,
  waveRegionHeight: 405,
  waveRegionCenterX: 325,
  waveRegionCenterY: 271,
  starRegionWidth: 688,
  starRegionHeight: 161,
  starRegionCenterX: 324,
  starRegionCenterY: 217.5,
  spawnTries: 20, // random positions tried per star before giving up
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

/**
 * A star on screen. (x, y) is its top-left corner. It claims its space as soon
 * as it spawns, but waits until `born` to start growing, so the waves under it
 * have shrunk out of the way first.
 */
interface Star {
  el: HTMLImageElement
  x: number
  y: number
  born: number
  dies: number
}

/**
 * A wave in grid cell (i, j). It's on while it's inside the wave region and
 * clear of every star. `since` is when it last turned on or off, and `from`
 * is the size it had then, so a change partway through a grow or shrink
 * carries on from the current size.
 */
interface Wave {
  el: HTMLImageElement
  i: number
  j: number
  on: boolean
  since: number
  from: number
}

const sea = document.querySelector<HTMLElement>('.sea')!
/** Waves inside the wave region, or shrinking out after leaving it, keyed by grid cell ("i,j"). */
const waves = new Map<string, Wave>()
const stars: Star[] = []
/** When recent stars appeared, for the per-second limit. */
const starStarts: number[] = []

/** Random value between two bounds, in either order. */
const random = (a: number, b: number) => a + Math.random() * (b - a)

const waveAngle = (params.waveAngle * Math.PI) / 180
const WAVE_VELOCITY = {
  x: -params.waveSpeed * Math.cos(waveAngle),
  y: -params.waveSpeed * Math.sin(waveAngle),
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

function overlaps(a: Rect, b: Rect, gap: number) {
  return (
    a.x < b.x + b.w + gap &&
    b.x < a.x + a.w + gap &&
    a.y < b.y + b.h + gap &&
    b.y < a.y + a.h + gap
  )
}

function starHits(star: Pick<Star, 'x' | 'y'>, rect: Rect) {
  return STAR_HITBOX.some((bar) =>
    overlaps({ ...bar, x: star.x + bar.x, y: star.y + bar.y }, rect, params.starGap),
  )
}

/** A wave's height scale at time t: growing towards full height while on, shrinking to nothing while off. */
function waveScale(wave: Wave, t: number) {
  const elapsed = t - wave.since
  return wave.on
    ? wave.from + (1 - wave.from) * easeIn(elapsed, params.waveAttack)
    : wave.from * easeOut(elapsed, params.waveRelease)
}

/**
 * Keeps a wave at every grid cell whose wave fits inside the wave region at
 * time t. The grid drifts with WAVE_VELOCITY, so a wave grows in (vertically) as its cell
 * drifts into the region and shrinks out as it drifts out. A wave touching a
 * star also shrinks out, and grows back once it's clear of every star.
 */
function updateWaves(t: number) {
  const { waveSpacingX: sx, waveSpacingY: sy, waveRowShift: shift } = params
  // Radii of the ellipse that wave centres must stay within so the whole wave fits.
  const rx = Math.max(0, params.waveRegionWidth - WAVE.w) / 2
  const ry = Math.max(0, params.waveRegionHeight - WAVE.h) / 2
  const driftX = WAVE_VELOCITY.x * t
  const driftY = WAVE_VELOCITY.y * t
  const inside = new Set<string>()

  // The centre of the wave in cell (i, j) is offset from the region's centre
  // by (i·sx + j·shift + driftX, j·sy + driftY).
  for (let j = Math.ceil((-ry - driftY) / sy); j * sy + driftY <= ry; j++) {
    const dy = j * sy + driftY
    const halfWidth = rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2))
    const rowOffset = j * shift + driftX
    for (let i = Math.ceil((-halfWidth - rowOffset) / sx); i * sx + rowOffset <= halfWidth; i++) {
      const key = `${i},${j}`
      inside.add(key)
      if (!waves.has(key)) {
        const el = createImg(WAVE)
        el.className = 'wave'
        el.style.scale = '1 0'
        waves.set(key, { el, i, j, on: false, since: t, from: 0 })
      }
    }
  }

  for (const [key, wave] of waves) {
    const x = params.waveRegionCenterX + wave.i * sx + wave.j * shift + driftX - WAVE.w / 2
    const y = params.waveRegionCenterY + wave.j * sy + driftY - WAVE.h / 2
    const rect = { x, y, w: WAVE.w, h: WAVE.h }
    const on = inside.has(key) && !stars.some((s) => starHits(s, rect))
    if (on !== wave.on) {
      wave.from = waveScale(wave, t)
      wave.on = on
      wave.since = t
    }
    const scale = waveScale(wave, t)
    if (scale <= 0 && !inside.has(key)) {
      wave.el.remove()
      waves.delete(key)
      continue
    }
    place(wave.el, x, y)
    wave.el.style.scale = `1 ${scale}` // full width; only the height grows and shrinks
  }
}

/**
 * Top-left corner for a w × h box whose centre is uniformly random inside the
 * star region. The ellipse is shrunk by the box's size so the box stays inside it.
 */
function randomStarPosition() {
  const r = Math.sqrt(Math.random())
  const angle = Math.random() * 2 * Math.PI
  const rx = Math.max(0, params.starRegionWidth - STAR.w) / 2
  const ry = Math.max(0, params.starRegionHeight - STAR.h) / 2
  return {
    x: params.starRegionCenterX + r * Math.cos(angle) * rx - STAR.w / 2,
    y: params.starRegionCenterY + r * Math.sin(angle) * ry - STAR.h / 2,
  }
}

/** Adds a star somewhere clear of the other stars. Waves shrink out of its way before it grows in. */
function spawnStar(now: number): boolean {
  for (let i = 0; i < params.spawnTries; i++) {
    const pos = randomStarPosition()
    const box = { ...pos, w: STAR.w, h: STAR.h }
    if (stars.some((s) => overlaps({ x: s.x, y: s.y, w: STAR.w, h: STAR.h }, box, params.starGap))) continue

    const el = createImg(STAR)
    el.className = 'star'
    place(el, pos.x, pos.y)
    el.style.scale = '0'
    const born = now + params.waveRelease
    stars.push({ el, ...pos, born, dies: born + random(params.starLifeMin, params.starLifeMax) })
    return true
  }
  return false
}

function removeDeadStars(now: number) {
  for (let i = stars.length - 1; i >= 0; i--) {
    if (stars[i].dies <= now) {
      stars[i].el.remove()
      stars.splice(i, 1)
    }
  }
}

/** 0 → 1 over `duration` seconds as `elapsed` grows, easing out. */
const easeIn = (elapsed: number, duration: number) =>
  duration > 0 ? 1 - (1 - Math.min(1, Math.max(0, elapsed / duration))) ** 3 : 1

/** 1 → 0 over `duration` seconds as `elapsed` grows: easeIn mirrored in time. */
const easeOut = (elapsed: number, duration: number) =>
  duration > 0 ? easeIn(duration - elapsed, duration) : 0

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

  const frame = (ms: number) => {
    // Cap the step so returning to a background tab doesn't jump ahead.
    const dt = lastFrame === undefined ? 0 : Math.min((ms - lastFrame) / 1000, 0.1)
    lastFrame = ms
    clock += dt

    removeDeadStars(clock)
    while (starStarts.length > 0 && starStarts[0] <= clock - 1) starStarts.shift()
    while (nextStar <= clock) {
      if (starStarts.length < params.starMaxPerSecond && spawnStar(clock)) starStarts.push(clock)
      nextStar += -Math.log(1 - Math.random()) / params.starRate
    }
    sizeStars(clock)
    updateWaves(clock)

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
