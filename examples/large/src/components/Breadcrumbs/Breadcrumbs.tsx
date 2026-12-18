import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Breadcrumbs.css'

/**
 * Breadcrumbs. Showing where a page sits; above the page title on nested pages.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface BreadcrumbsProps extends Omit<ComponentPropsWithoutRef<'nav'>, 'children'> {
  /** Content of the breadcrumbs. */
  children?: ReactNode
}

export function Breadcrumbs({ className, children, ...rest }: BreadcrumbsProps) {
  const classes = ['breadcrumbs', className].filter(Boolean).join(' ')
  return (
    <nav className={classes} {...rest}>
      {children}
    </nav>
  )
}
