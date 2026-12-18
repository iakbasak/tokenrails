import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Select.css'

/**
 * Select. Choosing one of up to 12 known options. More options: Combobox.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface SelectProps extends Omit<ComponentPropsWithoutRef<'select'>, 'children'> {
  /** Size of the select. Default: sm. */
  size?: 'sm' | 'md'
  /** Content of the select. */
  children?: ReactNode
}

export function Select({ size = 'sm', className, children, ...rest }: SelectProps) {
  const classes = ['select' + ' select--' + size, className].filter(Boolean).join(' ')
  return (
    <select className={classes} {...rest}>
      {children}
    </select>
  )
}
