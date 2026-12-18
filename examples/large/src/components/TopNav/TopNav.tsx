import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './TopNav.css'

/**
 * TopNav. The bar at the top of every app page: logo, global search, notifications, the user menu.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface TopNavProps extends Omit<ComponentPropsWithoutRef<'header'>, 'children'> {
  /** Content of the topnav. */
  children?: ReactNode
}

export function TopNav({ className, children, ...rest }: TopNavProps) {
  const classes = ['top-nav', className].filter(Boolean).join(' ')
  return (
    <header className={classes} {...rest}>
      {children}
    </header>
  )
}
