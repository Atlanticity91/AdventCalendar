// Procedurally painted baubles.
//
// Every ornament is a single canvas texture, so all of the "Christmas" has to be
// drawn here: a palette, a pattern, glitter, gloss and the metal cap. Nothing is
// loaded from disk. The pattern and palette are derived from the day number, and
// the scatter uses `mulberry32(day)`, so a given day always looks the same —
// re-renders and remounts never reshuffle it.

import { CanvasTexture, SRGBColorSpace } from 'three'
import { mulberry32 } from '../lib/rng'

/** Logical artboard. All coordinates below are in this 0..ART space. */
const ART = 128
/**
 * Physical pixels. Drawing at 2x keeps the number and the tiny details crisp on
 * a phone at devicePixelRatio 2; the sprite itself is only ~50 css px wide.
 */
const PIXELS = ART * 2

const CX = ART / 2
const CY = ART / 2
const R = 58
const TAU = Math.PI * 2

// A padlock, big enough to read at ornament size. Locked balls still show their
// day number, printed on the lock body.
const LOCK = {
  shackleX: CX,
  shackleY: 40,
  shackleR: 22,
  shackleW: 11,
  bodyX: 30,
  bodyY: 52,
  bodyW: 68,
  bodyH: 58,
  bodyRadius: 12,
  numberY: 81,
  numberSize: 38,
}

const LOCK_INK = '#1c2238'
const LOCK_TEXT = '#eef4ff'

/** Steel, used for locked balls so they never look "available". */
const LOCKED = { accent: '#c7d0e2', main: '#9aa3bd', deep: '#4b5470', cap: '#e4e9f4' }

interface Palette {
  /** Highlight end of the base gradient. */
  accent: string
  /** Main body colour. */
  main: string
  /** Rim/shadow end of the base gradient. */
  deep: string
  /** Metal cap colour. */
  cap: string
}

// Five bauble colours, each with a matching cap. `day % PALETTES.length` picks
// one; the 5- and 6-step cycles mean every palette/pattern combination appears.
const PALETTES: readonly Palette[] = [
  { accent: '#ff9a9a', main: '#c01427', deep: '#6e0a14', cap: '#e8c06a' }, // red
  { accent: '#ffe29a', main: '#d4a02f', deep: '#7a5410', cap: '#f7dd9a' }, // gold
  { accent: '#8fe8bb', main: '#237a53', deep: '#0d3a27', cap: '#e8c06a' }, // pine
  { accent: '#a8dbff', main: '#2f6fb0', deep: '#123f6a', cap: '#dce6f5' }, // ice
  { accent: '#f0b6e4', main: '#8a2f77', deep: '#4a1640', cap: '#f3d58a' }, // plum
]

const roundRect = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => {
  g.beginPath()
  // `roundRect` is Safari 16.4+; fall back to a square rather than throwing.
  if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, r)
  else g.rect(x, y, w, h)
  g.fill()
}

/** Runs `paint` with the drawing surface clipped to the ball. */
function onBall(g: CanvasRenderingContext2D, paint: () => void) {
  g.save()
  g.beginPath()
  g.arc(CX, CY, R, 0, TAU)
  g.clip()
  paint()
  g.restore()
}

// ------------------------------------------------------------------ patterns

/** Vertical bands, the classic striped bauble. */
function stripes(g: CanvasRenderingContext2D, p: Palette) {
  onBall(g, () => {
    const w = R * 0.26
    g.globalAlpha = 0.3
    g.fillStyle = p.accent
    for (let x = CX - R - w; x < CX + R; x += w) g.fillRect(x, CY - R, w / 2, R * 2)
    g.globalAlpha = 1
  })
}

/** A staggered grid of dots. */
function dots(g: CanvasRenderingContext2D, p: Palette, rand: () => number) {
  onBall(g, () => {
    const step = R * 0.34
    g.globalAlpha = 0.42
    g.fillStyle = p.accent
    for (let row = -2; row <= 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const x = CX + col * step + (row % 2 ? step / 2 : 0) + (rand() - 0.5) * 2
        const y = CY + row * step + (rand() - 0.5) * 2
        if (Math.hypot(x - CX, y - CY) > R - 5) continue
        g.beginPath()
        g.arc(x, y, R * 0.055, 0, TAU)
        g.fill()
      }
    }
    g.globalAlpha = 1
  })
}

/** One six-armed snowflake, frosted over the body. */
function snowflake(g: CanvasRenderingContext2D, p: Palette, alpha = 0.5) {
  onBall(g, () => {
    g.save()
    g.translate(CX, CY)
    g.globalAlpha = alpha
    g.strokeStyle = p.accent
    g.lineCap = 'round'
    g.lineWidth = 2.2

    const len = R * 0.8
    for (let i = 0; i < 6; i++) {
      g.rotate(TAU / 6)
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(0, -len)
      g.stroke()

      // Two pairs of side branches, so it reads as a snowflake, not a star.
      for (const at of [0.52, 0.76]) {
        for (const side of [-1, 1]) {
          g.beginPath()
          g.moveTo(0, -len * at)
          g.lineTo(side * len * 0.15, -len * (at + 0.12))
          g.stroke()
        }
      }
    }

    g.beginPath()
    g.arc(0, 0, R * 0.07, 0, TAU)
    g.fillStyle = p.accent
    g.fill()
    g.restore()
  })
}

/** Zigzag bands wrapped around the ball. */
function chevrons(g: CanvasRenderingContext2D, p: Palette) {
  onBall(g, () => {
    g.globalAlpha = 0.35
    g.strokeStyle = p.accent
    g.lineJoin = 'round'
    g.lineWidth = 5
    const step = R * 0.3
    for (let y = CY - R; y < CY + R + step; y += step) {
      g.beginPath()
      let first = true
      let up = true
      for (let x = CX - R - step; x <= CX + R + step; x += step * 0.7) {
        const py = y + (up ? -step * 0.25 : step * 0.25)
        if (first) {
          g.moveTo(x, py)
          first = false
        } else {
          g.lineTo(x, py)
        }
        up = !up
      }
      g.stroke()
    }
    g.globalAlpha = 1
  })
}

/** Scattered four-point sparkles, like tinsel glints. */
function sparkles(g: CanvasRenderingContext2D, p: Palette, rand: () => number) {
  onBall(g, () => {
    g.fillStyle = p.accent
    for (let i = 0; i < 14; i++) {
      const angle = rand() * TAU
      const dist = Math.sqrt(rand()) * (R - 8)
      const x = CX + Math.cos(angle) * dist
      const y = CY + Math.sin(angle) * dist
      const s = 1.6 + rand() * 2.6
      g.globalAlpha = 0.35 + rand() * 0.4
      // Two crossed slivers make a compact star.
      g.beginPath()
      g.moveTo(x, y - s)
      g.lineTo(x + s * 0.3, y)
      g.lineTo(x, y + s)
      g.lineTo(x - s * 0.3, y)
      g.closePath()
      g.fill()
      g.beginPath()
      g.moveTo(x - s, y)
      g.lineTo(x, y + s * 0.3)
      g.lineTo(x + s, y)
      g.lineTo(x, y - s * 0.3)
      g.closePath()
      g.fill()
    }
    g.globalAlpha = 1
  })
}

/** Diagonal candy-cane bands. */
function candyCane(g: CanvasRenderingContext2D, p: Palette) {
  onBall(g, () => {
    g.save()
    g.translate(CX, CY)
    g.rotate(-Math.PI / 4)
    const w = R * 0.3
    g.globalAlpha = 0.32
    g.fillStyle = '#ffffff'
    for (let x = -R * 1.6; x < R * 1.6; x += w * 2) g.fillRect(x, -R * 1.6, w, R * 3.2)
    g.globalAlpha = 0.45
    g.fillStyle = p.accent
    for (let x = -R * 1.6 + w; x < R * 1.6; x += w * 2) g.fillRect(x, -R * 1.6, w, R * 3.2)
    g.restore()
  })
}

/** Picks the painted pattern for a day. Split from the table so every entry can
 *  take the same three arguments. */
function paintPattern(
  g: CanvasRenderingContext2D,
  p: Palette,
  rand: () => number,
  index: number,
) {
  switch (index) {
    case 0:
      stripes(g, p)
      break
    case 1:
      dots(g, p, rand)
      break
    case 2:
      snowflake(g, p, 0.5)
      break
    case 3:
      chevrons(g, p)
      break
    case 4:
      sparkles(g, p, rand)
      break
    default:
      candyCane(g, p)
  }
}

// -------------------------------------------------------------------- finishing

/** Tiny white specks across the ball — the "sugared" look. */
function glitter(g: CanvasRenderingContext2D, rand: () => number) {
  onBall(g, () => {
    g.fillStyle = '#ffffff'
    for (let i = 0; i < 22; i++) {
      const angle = rand() * TAU
      const dist = Math.sqrt(rand()) * (R - 3)
      const x = CX + Math.cos(angle) * dist
      const y = CY + Math.sin(angle) * dist
      g.globalAlpha = 0.25 + rand() * 0.45
      g.fillRect(x, y, 0.8 + rand() * 1.4, 0.8 + rand() * 1.4)
    }
    g.globalAlpha = 1
  })
}

/** Curved shading that turns a flat circle into a sphere, plus a soft gloss. */
function shade(g: CanvasRenderingContext2D) {
  onBall(g, () => {
    const rim = g.createRadialGradient(CX - R * 0.3, CY - R * 0.35, R * 0.15, CX, CY, R * 1.02)
    rim.addColorStop(0, 'rgba(255,255,255,0)')
    rim.addColorStop(0.7, 'rgba(0,0,0,0.06)')
    rim.addColorStop(1, 'rgba(0,0,0,0.42)')
    g.fillStyle = rim
    g.fillRect(CX - R, CY - R, R * 2, R * 2)

    const gloss = g.createRadialGradient(
      CX - R * 0.3,
      CY - R * 0.4,
      0,
      CX - R * 0.3,
      CY - R * 0.4,
      R * 0.55,
    )
    gloss.addColorStop(0, 'rgba(255,255,255,0.6)')
    gloss.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gloss
    g.fillRect(CX - R, CY - R, R * 2, R * 2)
  })

  // A thin dark rim separates the ball from the dark pine behind it.
  g.beginPath()
  g.arc(CX, CY, R, 0, TAU)
  g.lineWidth = 2
  g.strokeStyle = 'rgba(0,0,0,0.3)'
  g.stroke()
}

/** The gold cap and its hanging loop. */
function cap(g: CanvasRenderingContext2D, colour: string) {
  // Loop first, so the cap covers its lower half.
  g.beginPath()
  g.arc(CX, 6, 4, Math.PI, TAU)
  g.lineWidth = 2.5
  g.strokeStyle = colour
  g.lineCap = 'round'
  g.stroke()

  const gradient = g.createLinearGradient(CX - 10, 0, CX + 10, 0)
  gradient.addColorStop(0, 'rgba(0,0,0,0.25)')
  gradient.addColorStop(0.35, colour)
  gradient.addColorStop(0.6, '#ffffff')
  gradient.addColorStop(1, 'rgba(0,0,0,0.25)')
  g.fillStyle = gradient
  roundRect(g, CX - 10, 8, 20, 12, 3)

  // Two ridges, so the cap reads as metal rather than a sticker.
  g.strokeStyle = 'rgba(0,0,0,0.22)'
  g.lineWidth = 1
  for (const dx of [-4, 4]) {
    g.beginPath()
    g.moveTo(CX + dx, 9)
    g.lineTo(CX + dx, 19)
    g.stroke()
  }
}

// ----------------------------------------------------------------------- text

/** The day number, outlined so it survives any pattern behind it. */
function dayNumber(g: CanvasRenderingContext2D, day: number) {
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 58px system-ui, sans-serif'
  g.lineWidth = 7
  g.lineJoin = 'round'
  g.strokeStyle = 'rgba(28, 6, 16, 0.62)'
  g.strokeText(String(day), CX, CY + 2)
  g.fillStyle = '#ffffff'
  g.fillText(String(day), CX, CY + 2)
}

function padlock(g: CanvasRenderingContext2D, day: number) {
  g.strokeStyle = LOCK_INK
  g.lineWidth = LOCK.shackleW
  g.lineCap = 'round'
  g.beginPath()
  g.arc(LOCK.shackleX, LOCK.shackleY, LOCK.shackleR, Math.PI, 0)
  g.stroke()

  g.fillStyle = LOCK_INK
  roundRect(g, LOCK.bodyX, LOCK.bodyY, LOCK.bodyW, LOCK.bodyH, LOCK.bodyRadius)

  g.fillStyle = LOCK_TEXT
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `bold ${LOCK.numberSize}px system-ui, sans-serif`
  g.fillText(String(day), LOCK.shackleX, LOCK.numberY)
}

// -------------------------------------------------------------------- texture

/**
 * Paint one ornament and return it as a texture. `null` means the canvas 2D
 * context is unavailable, in which case the ornament simply is not drawn — the
 * same contract the previous single-colour version had.
 */
export function makeBallTexture(day: number, available: boolean): CanvasTexture | null {
  const canvas = document.createElement('canvas')
  canvas.width = PIXELS
  canvas.height = PIXELS

  const g = canvas.getContext('2d')
  if (!g) return null
  g.scale(PIXELS / ART, PIXELS / ART)

  const rand = mulberry32(day * 7919 + 17)
  const palette = available ? PALETTES[day % PALETTES.length] : LOCKED

  // Base sphere. Highlight sits up-left, matching the scene's key light.
  const base = g.createRadialGradient(CX - 16, CY - 20, 6, CX, CY, R)
  base.addColorStop(0, palette.accent)
  base.addColorStop(1, palette.deep)
  g.fillStyle = base
  g.beginPath()
  g.arc(CX, CY, R, 0, TAU)
  g.fill()

  if (available) {
    paintPattern(g, palette, rand, day % 6)
    // A frosted snowflake over some palettes, for a second layer of detail.
    if (day % 3 === 0) snowflake(g, palette, 0.22)
    glitter(g, rand)
  } else {
    // Locked balls get a faint snowflake watermark — frosted, not festive.
    snowflake(g, { ...LOCKED, accent: '#e8eefc' }, 0.12)
    glitter(g, rand)
  }

  shade(g)
  cap(g, palette.cap)

  // Day 32 is 1 January in the JSON, but the calendar's last window is "1".
  const label = day === 32 ? 1 : day
  if (available) dayNumber(g, label)
  else padlock(g, label)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
