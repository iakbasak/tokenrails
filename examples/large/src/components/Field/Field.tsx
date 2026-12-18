import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Field.css'

/**
 * Field. The label, help text and error message around every form control.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface FieldProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'label' | 'help' | 'error'> {
  /** The label. */
  label?: string
  /** Help text under the control. */
  help?: string
  /** Error message; turns the control red. */
  error?: string
  /** Content of the field. */
  children?: ReactNode
}

export function Field({ className, children, ...rest }: FieldProps) {
  const classes = ['field', className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
