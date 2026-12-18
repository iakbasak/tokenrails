import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './EmptyState.css'

/**
 * EmptyState. A list or table with nothing in it yet: an icon, a headline, a sentence and one action.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface EmptyStateProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'icon' | 'title' | 'description' | 'action'> {
  /** Size of the emptystate. Default: sm. */
  size?: 'sm' | 'lg'
  /** Icon name. */
  icon?: string
  /** Headline. */
  title?: string
  /** One sentence. */
  description?: string
  /** One Button. */
  action?: ReactNode
  /** Content of the emptystate. */
  children?: ReactNode
}

export function EmptyState({ size = 'sm', className, children, ...rest }: EmptyStateProps) {
  const classes = ['empty-state' + ' empty-state--' + size, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
