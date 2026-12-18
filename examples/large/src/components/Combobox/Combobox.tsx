import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Combobox.css'

/**
 * Combobox. Choosing from many options with search.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface ComboboxProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Content of the combobox. */
  children?: ReactNode
}

export function Combobox({ className, children, ...rest }: ComboboxProps) {
  const classes = ['combobox', className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
