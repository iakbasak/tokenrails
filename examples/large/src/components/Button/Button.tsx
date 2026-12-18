import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Button.css'

/**
 * Button. Every action: submit, save, open a dialog, confirm. One primary button per view.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface ButtonProps extends Omit<ComponentPropsWithoutRef<'button'>, 'children'> {
  /** Variant of the button. Default: primary. */
  variant?: 'primary' | 'secondary' | 'tertiary' | 'danger'
  /** Size of the button. Default: sm. */
  size?: 'sm' | 'md' | 'lg'
  /** Content of the button. */
  children?: ReactNode
}

export function Button({ variant = 'primary', size = 'sm', className, children, ...rest }: ButtonProps) {
  const classes = ['button' + ' button--' + variant + ' button--' + size, className].filter(Boolean).join(' ')
  return (
    <button className={classes} {...rest}>
      {children}
    </button>
  )
}
