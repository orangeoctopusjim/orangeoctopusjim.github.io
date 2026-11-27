import './style.css'
import waveUrl from './assets/wave.svg'
import starUrl from './assets/star.svg'

type Kind = 'wave' | 'star'

const sprites: Record<Kind, { src: string; width: number; height: number }> = {
  wave: { src: waveUrl, width: 76.87, height: 29.42 },
  star: { src: starUrl, width: 102, height: 47 },
}

// Design size of the cluster, in Figma px.
const SEA_WIDTH = 665
const SEA_HEIGHT = 333

// Top-left corner of each element within the cluster, in Figma px.
const layout: { kind: Kind; x: number; y: number }[] = [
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

function createSprite(kind: Kind, x: number, y: number): HTMLImageElement {
  const { src, width, height } = sprites[kind]
  const img = document.createElement('img')
  img.src = src
  img.alt = ''
  img.width = Math.round(width)
  img.height = Math.round(height)
  img.className = kind
  img.style.left = `${(x / SEA_WIDTH) * 100}%`
  img.style.top = `${(y / SEA_HEIGHT) * 100}%`
  img.style.width = `${(width / SEA_WIDTH) * 100}%`
  return img
}

document
  .querySelector<HTMLElement>('.sea')!
  .append(...layout.map(({ kind, x, y }) => createSprite(kind, x, y)))
