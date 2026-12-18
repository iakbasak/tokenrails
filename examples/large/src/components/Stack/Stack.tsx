import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Stack.css'

/**
 * Stack. Vertical or horizontal spacing between children, by a space token.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface StackProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Direction of the stack. Default: row. */
  direction?: 'row' | 'column'
  /** Gap of the stack. Default: 1. */
  gap?: '1' | '2' | '3' | '4' | '6' | '8'
  /** Content of the stack. */
  children?: ReactNode
}

export function Stack({ direction = 'row', gap = '1', className, children, ...rest }: StackProps) {
  const classes = ['stack' + ' stack--' + direction + ' stack--' + gap, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
