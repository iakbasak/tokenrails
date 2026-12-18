import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Pagination.css'

/**
 * Pagination. Paging through tables and lists longer than 25 items.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface PaginationProps extends Omit<ComponentPropsWithoutRef<'nav'>, 'children' | 'page' | 'pageCount' | 'onChange'> {
  /** Current page, from 1. */
  page?: number
  /** Number of pages. */
  pageCount?: number
  /** Called with the new page. */
  onChange?: (page: number) => void
  /** Content of the pagination. */
  children?: ReactNode
}

export function Pagination({ className, children, ...rest }: PaginationProps) {
  const classes = ['pagination', className].filter(Boolean).join(' ')
  return (
    <nav className={classes} {...rest}>
      {children}
    </nav>
  )
}
