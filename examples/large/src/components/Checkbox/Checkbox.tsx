import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Checkbox.css'

/**
 * Checkbox. Turning one option on or off inside a form, or selecting table rows.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface CheckboxProps extends Omit<ComponentPropsWithoutRef<'input'>, 'children'> {
  /** Content of the checkbox. */
  children?: ReactNode
}

export function Checkbox({ className, ...rest }: CheckboxProps) {
  const classes = ['checkbox', className].filter(Boolean).join(' ')
  return <input className={classes} {...rest} />
}
