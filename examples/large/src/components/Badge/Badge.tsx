import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Badge.css'

/**
 * Badge. A short status next to a name: Active, Draft, Failed.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface BadgeProps extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  /** Tone of the badge. Default: neutral. */
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger'
  /** Size of the badge. Default: sm. */
  size?: 'sm' | 'md'
  /** Content of the badge. */
  children?: ReactNode
}

export function Badge({ tone = 'neutral', size = 'sm', className, children, ...rest }: BadgeProps) {
  const classes = ['badge' + ' badge--' + tone + ' badge--' + size, className].filter(Boolean).join(' ')
  return (
    <span className={classes} {...rest}>
      {children}
    </span>
  )
}
