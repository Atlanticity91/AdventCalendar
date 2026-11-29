import type { EffectName } from './effects'

export interface Ticket {
  id: string
  label: string
  note?: string
}

export interface LetterContent {
  title: string
  text: string
  image?: string
  ticket?: Ticket
  /** Spotify link shown as a ticket inside the letter. */
  spotify?: string
  /** Citation shown right-aligned under the letter text when set. */
  author?: string
  /** Fired when this letter opens, in order. See lib/effects.ts. */
  effects?: EffectName[]
}