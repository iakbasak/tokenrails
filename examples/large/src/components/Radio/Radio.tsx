import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Radio.css'

/**
 * Radio. Choosing one of 2-5 options shown at once.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface RadioProps extends Omit<ComponentPropsWithoutRef<'input'>, 'children'> {
  /** Content of the radio. */
  children?: ReactNode
}

export function Radio({ className, ...rest }: RadioProps) {
  const classes = ['radio', className].filter(Boolean).join(' ')
  return <input className={classes} {...rest} />
}
