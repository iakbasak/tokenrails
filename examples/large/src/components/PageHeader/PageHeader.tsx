import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './PageHeader.css'

/**
 * PageHeader. The title of a page with its breadcrumbs, description and primary actions.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface PageHeaderProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Content of the pageheader. */
  children?: ReactNode
}

export function PageHeader({ className, children, ...rest }: PageHeaderProps) {
  const classes = ['page-header', className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
