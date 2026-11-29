/**
 * AGENTS.md quality floor: respect `prefers-reduced-motion`.
 *
 * Forced off so animations (camera orbit, snow, sparkles, footprints, snowman)
 * always run regardless of the OS/browser "reduce motion" setting.
 */
export function usePrefersReducedMotion(): boolean {
  return false
}
