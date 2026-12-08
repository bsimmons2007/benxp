import type { SectionKey } from './sections'

const ink = 'var(--color-ink)'

/** Deep tile fills per section (white glyph on top), derived from theme vars so no hex lives in components. */
export const SECTION_TINT: Record<SectionKey, string> = {
  lifting:    'var(--accent)',
  cardio:     `color-mix(in srgb, var(--cat-wellness) 55%, ${ink})`,
  sleep:      `color-mix(in srgb, var(--cat-sleep) 50%, ${ink})`,
  water:      `color-mix(in srgb, var(--cat-cardio) 78%, ${ink})`,
  mood:       `color-mix(in srgb, var(--cat-books) 70%, ${ink})`,
  books:      `color-mix(in srgb, var(--cat-gaming) 60%, ${ink})`,
  nutrition:  `color-mix(in srgb, var(--cat-mood) 65%, ${ink})`,
  hobbies:    `color-mix(in srgb, var(--green) 70%, ${ink})`,
  skate:      `color-mix(in srgb, var(--green) 70%, ${ink})`,
  fortnite:   `color-mix(in srgb, var(--cat-gaming) 60%, ${ink})`,
  basketball: `color-mix(in srgb, var(--cat-sports) 75%, ${ink})`,
  challenges: 'var(--text-primary)',
}
