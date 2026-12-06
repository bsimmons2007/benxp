import { animate as animeAnimate } from 'animejs'

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// animejs wrapper: with reduced motion the animation resolves almost instantly.
export const animate = ((targets: unknown, params: Record<string, unknown>) =>
  animeAnimate(targets as never, (prefersReducedMotion() ? { ...params, duration: 1, delay: 0 } : params) as never)) as typeof animeAnimate
