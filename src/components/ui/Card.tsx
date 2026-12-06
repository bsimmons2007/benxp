import type { CSSProperties, ReactNode } from 'react'

interface CardProps {
  children:    ReactNode
  className?:  string
  style?:      CSSProperties
  /** Highlight with accent border */
  accent?:     boolean
  /** @deprecated use accent */
  goldBorder?: boolean
  /** Remove default padding */
  noPadding?:  boolean
  id?:         string
}

export function Card({ children, className = '', style, accent = false, goldBorder = false, noPadding = false, id }: CardProps) {
  const highlighted = accent || goldBorder
  return (
    <div
      id={id}
      className={`rounded-2xl ${noPadding ? '' : 'p-4'} ${className}`}
      style={{
        background: 'var(--card-bg)',
        border:     highlighted ? '1px solid var(--accent)' : '1px solid var(--border)',
        boxShadow:  highlighted ? 'var(--shadow-md)' : 'var(--card-shadow)',
        ...(id ? { scrollMarginTop: 84 } : null),
        ...style,
      }}
    >
      {children}
    </div>
  )
}
