import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Switch.css'

/**
 * Switch. A setting that applies immediately, without a save button.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface SwitchProps extends Omit<ComponentPropsWithoutRef<'button'>, 'children'> {
  /** Size of the switch. Default: sm. */
  size?: 'sm' | 'md'
  /** Content of the switch. */
  children?: ReactNode
}

export function Switch({ size = 'sm', className, children, ...rest }: SwitchProps) {
  const classes = ['switch' + ' switch--' + size, className].filter(Boolean).join(' ')
  return (
    <button className={classes} {...rest}>
      {children}
    </button>
  )
}
