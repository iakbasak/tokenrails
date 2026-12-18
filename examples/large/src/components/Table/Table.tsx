import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Table.css'

/**
 * Table. Rows of records with columns: sortable headers, row selection, row actions. Wrap in a Card for a border.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface TableProps extends Omit<ComponentPropsWithoutRef<'table'>, 'children'> {
  /** Density of the table. Default: compact. */
  density?: 'compact' | 'default'
  /** Content of the table. */
  children?: ReactNode
}

export function Table({ density = 'compact', className, children, ...rest }: TableProps) {
  const classes = ['table' + ' table--' + density, className].filter(Boolean).join(' ')
  return (
    <table className={classes} {...rest}>
      {children}
    </table>
  )
}
