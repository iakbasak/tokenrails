import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Alert.css'

/**
 * Alert. A message about the whole page or section that stays until resolved.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface AlertProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Tone of the alert. Default: info. */
  tone?: 'info' | 'success' | 'warning' | 'danger'
  /** Content of the alert. */
  children?: ReactNode
}

export function Alert({ tone = 'info', className, children, ...rest }: AlertProps) {
  const classes = ['alert' + ' alert--' + tone, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
