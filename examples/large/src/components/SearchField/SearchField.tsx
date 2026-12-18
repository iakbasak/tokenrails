import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './SearchField.css'

/**
 * SearchField. Searching and filtering a list or table.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface SearchFieldProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Size of the searchfield. Default: sm. */
  size?: 'sm' | 'md'
  /** Content of the searchfield. */
  children?: ReactNode
}

export function SearchField({ size = 'sm', className, children, ...rest }: SearchFieldProps) {
  const classes = ['search-field' + ' search-field--' + size, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
