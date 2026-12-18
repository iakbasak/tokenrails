import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './PageHeader.css'

/**
 * PageHeader. The title of a page with its breadcrumbs, description and primary actions.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface PageHeaderProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'title' | 'description' | 'actions' | 'breadcrumbs'> {
  /** Page title (h1). */
  title?: string
  /** One line under the title. */
  description?: string
  /** Buttons on the right; one primary. */
  actions?: ReactNode
  /** Breadcrumbs above the title. */
  breadcrumbs?: ReactNode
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
