import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Card.css'

/**
 * Card. A group of related content on a page: summaries, settings sections, grid items.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface CardProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'onClick'> {
  /** Variant of the card. Default: default. */
  variant?: 'default' | 'interactive' | 'selected'
  /** Makes the card interactive: use with variant interactive. */
  onClick?: () => void
  /** Content of the card. */
  children?: ReactNode
}

export function Card({ variant = 'default', className, children, ...rest }: CardProps) {
  const classes = ['card' + ' card--' + variant, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
