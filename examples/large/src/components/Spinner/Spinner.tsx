import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Spinner.css'

/**
 * Spinner. Loading that takes under 2 seconds. Longer: a skeleton.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface SpinnerProps extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  /** Size of the spinner. Default: sm. */
  size?: 'sm' | 'md' | 'lg'
  /** Content of the spinner. */
  children?: ReactNode
}

export function Spinner({ size = 'sm', className, children, ...rest }: SpinnerProps) {
  const classes = ['spinner' + ' spinner--' + size, className].filter(Boolean).join(' ')
  return (
    <span className={classes} {...rest}>
      {children}
    </span>
  )
}
