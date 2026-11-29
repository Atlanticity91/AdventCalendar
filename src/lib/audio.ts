// Procedural sound effects — no files, everything synthesised. Nothing runs until
// a user gesture, because browsers block audio until then.
//
//   sfx -> master -> destination
//
// Background music was removed deliberately; every sound below is a one-shot
// effect triggered by the UI (a torn coupon, a firework, a bell, ...).

import { getSoundPrefs } from './store'
import { mulberry32 } from './rng'

type AudioCtor = new () => AudioContext

let ctx: AudioContext | null = null
let master: GainNode | null = null
let sfxBus: GainNode | null = null

// Set when the browser refuses to construct an AudioContext at all. Retrying on
// every effect would only fill the console; this is a "no audio here" browser,
// not a transient failure. Sound is optional, so silence is the right answer.
let ctxRefused = false

// Varying the seed per burst keeps successive noise bursts from sounding identical.
let noiseSeed = 1

/**
 * True only when the context can actually produce sound right now.
 *
 * A suspended context has a *frozen* `currentTime`. Anything scheduled against it
 * is held until it resumes and then fires late — and if several notes were queued
 * across a frozen span they all arrive at once. So nothing is scheduled into a
 * context that is not running.
 */
function canPlay(a: AudioContext | null): a is AudioContext {
  return !!a && a.state === 'running'
}

/**
 * Lazily creates the context and resumes it if the browser suspended it.
 *
 * Every call is wrapped: constructing or wiring an AudioContext can throw (some
 * embedded webviews and browsers with a per-page context limit do exactly that),
 * and a sound effect must never be able to take the calendar down. A throw here
 * used to escape from `<Effects>`'s effect, where React unmounts the whole tree
 * and leaves a bare blue page — which is what "nothing shows after the countdown"
 * looked like.
 */
function ensure(): AudioContext | null {
  if (typeof window === 'undefined' || ctxRefused) return null

  try {
    if (!ctx) {
      const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor }
      const Ctor = w.AudioContext ?? w.webkitAudioContext
      if (!Ctor) {
        ctxRefused = true
        return null
      }

      ctx = new Ctor()

      master = ctx.createGain()
      sfxBus = ctx.createGain()

      sfxBus.connect(master)
      master.connect(ctx.destination)

      sfxBus.gain.value = getSoundPrefs().effects
    }

    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    return ctx
  } catch {
    ctx = null
    master = null
    sfxBus = null
    ctxRefused = true
    return null
  }
}

// ---------------------------------------------------------------- effects

/** Filtered noise burst with a decaying envelope. */
export function noise(
  dur: number,
  freq: number,
  vol: number,
  type: BiquadFilterType = 'lowpass',
): void {
  const a = ensure()
  if (!a || !sfxBus || !canPlay(a)) return

  try {
    const rand = mulberry32(noiseSeed++)
    const buffer = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      // Ramp down so the burst ends rather than clicks.
      data[i] = (rand() * 2 - 1) * (1 - i / data.length)
    }

    const src = a.createBufferSource()
    src.buffer = buffer

    const filter = a.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq

    const gain = a.createGain()
    gain.gain.value = vol

    src.connect(filter)
    filter.connect(gain)
    gain.connect(sfxBus)
    src.start()
  } catch {
    // Silence on a broken audio graph; never let it reach React (see ensure()).
  }
}

/** Oscillator swept from f0 to f1 over `dur` seconds. */
export function tone(
  f0: number,
  f1: number,
  dur: number,
  vol: number,
  type: OscillatorType = 'sine',
  delay = 0,
): void {
  const a = ensure()
  if (!a || !sfxBus || !canPlay(a)) return

  try {
    const t = a.currentTime + delay
    const osc = a.createOscillator()
    const gain = a.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(f0, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur)

    gain.gain.setValueAtTime(vol, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur)

    osc.connect(gain)
    gain.connect(sfxBus)
    osc.start(t)
    osc.stop(t + dur)
  } catch {
    // Silence on a broken audio graph; never let it reach React (see ensure()).
  }
}

export function playWhistle(): void {
  tone(400, 1500, 0.7, 0.07)
}

export function playPop(): void {
  noise(0.15, 3000, 0.35, 'bandpass')
}

// The reveal bell.
const BELL_NOTES = [523, 659, 784, 1047, 784, 1047]
const BELL_STEP = 0.22
const BELL_DECAY = 1

export function playBells(): void {
  BELL_NOTES.forEach((f, i) => tone(f, f * 0.995, BELL_DECAY, 0.12, 'triangle', i * BELL_STEP))
}

/** Paper tearing: two bandpass noise swipes. */
export function playTear(): void {
  noise(0.25, 2500, 0.5, 'bandpass')
  window.setTimeout(() => noise(0.15, 4000, 0.4, 'bandpass'), 120)
}

export function playShutter(): void {
  noise(0.06, 1200, 0.3, 'bandpass')
  tone(900, 300, 0.08, 0.12, 'square')
}

export function playBoom(): void {
  noise(1.2, 500, 0.6)
  tone(120, 30, 0.6, 0.5)
  window.setTimeout(() => noise(0.6, 7000, 0.12, 'highpass'), 150)
}

// --------------------------------------------------------------- volumes

/** Push the persisted effects volume onto the live node. Call after changing it. */
export function applyVolumes(): void {
  if (!sfxBus) return
  try {
    sfxBus.gain.value = getSoundPrefs().effects
  } catch {
    // A closed or broken node must not break the settings panel.
  }
}

/**
 * Resume the context from a user gesture, e.g. the first tap on the scene.
 *
 * Tearing a coupon or opening a letter is itself a gesture, so this is the
 * moment the browser lets the effect bus start. Safe to call repeatedly.
 */
export function unlockAudio(): void {
  ensure()
}
