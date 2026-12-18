import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Input.css'

/**
 * Input. Single-line text entry, always inside a Field.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface InputProps extends Omit<ComponentPropsWithoutRef<'input'>, 'children'> {
  /** Size of the input. Default: sm. */
  size?: 'sm' | 'md'
  /** Content of the input. */
  children?: ReactNode
}

export function Input({ size = 'sm', className, ...rest }: InputProps) {
  const classes = ['input' + ' input--' + size, className].filter(Boolean).join(' ')
  return <input className={classes} {...rest} />
}
