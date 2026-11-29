import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Sprite } from 'three'
import { makeBallTexture } from './ornament-texture'

export type OrnamentState = 'available' | 'locked' | 'opened'

interface OrnamentProps {
  day: number
  position: [number, number, number]
  state: OrnamentState
  /** Today's ornament gets a slightly stronger pulse. */
  today?: boolean
  /** Just opened: fly toward the tray before the App removes it. */
  leaving?: boolean
  onClick: (day: number) => void
}

const BASE_SCALE = 0.44

/** How long the ball takes to fly off to the tray. App delays opening the letter
 *  by this much so the animation is actually visible. */
export const LEAVE_MS = 380

// Where the ball heads: up and to the right, toward the tray rail, shrinking away.
const LEAVE_DX = 5
const LEAVE_DY = 1.5

export function Ornament({
  day,
  position,
  state,
  today = false,
  leaving = false,
  onClick,
}: OrnamentProps) {
  const spriteRef = useRef<Sprite | null>(null)
  const leaveStartRef = useRef<number | null>(null)
  const available = state === 'available'

  const texture = useMemo(
    () => (state === 'opened' ? null : makeBallTexture(day, available)),
    [day, available, state],
  )

  // We own this texture, so R3F will not dispose it for us.
  useEffect(() => () => texture?.dispose(), [texture])

  // Gentle pulse on available ornaments; today's pulses a little harder.
  // While `leaving`, the ball flies toward the tray instead.
  useFrame((frameState) => {
    const sprite = spriteRef.current
    if (!sprite) return

    if (leaving) {
      if (leaveStartRef.current === null) leaveStartRef.current = frameState.clock.elapsedTime
      const t = Math.min(
        1,
        (frameState.clock.elapsedTime - leaveStartRef.current) / (LEAVE_MS / 1000),
      )
      // Ease in, so it accelerates away rather than sliding linearly.
      const e = t * t
      sprite.position.set(position[0] + e * LEAVE_DX, position[1] + e * LEAVE_DY, position[2])
      sprite.scale.setScalar(BASE_SCALE * (1 - e))
      return
    }

    if (leaveStartRef.current !== null) {
      leaveStartRef.current = null
      sprite.position.set(position[0], position[1], position[2])
    }

    if (!available) return
    const depth = today ? 0.12 : 0.08
    const pulse = 1 + Math.sin(frameState.clock.elapsedTime * 2 + day * 0.5) * depth
    sprite.scale.setScalar(BASE_SCALE * pulse)
  })

  if (!texture) return null

  return (
    // A Sprite always faces the camera, so the number is readable from any angle
    // and still gets correctly occluded by the tree.
    <sprite
      ref={spriteRef}
      position={position}
      scale={[BASE_SCALE, BASE_SCALE, BASE_SCALE]}
      onClick={(e) => {
        e.stopPropagation()
        // Drag-safe: only treat as a click if the pointer moved less than ~6px
        if (e.delta > 6) return
        onClick(day)
      }}
    >
      <spriteMaterial map={texture} />
    </sprite>
  )
}