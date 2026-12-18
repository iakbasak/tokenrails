import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Tabs.css'

/**
 * Tabs. Switching between views of the same object.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface TabsProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Variant of the tabs. Default: underline. */
  variant?: 'underline' | 'pill'
  /** Content of the tabs. */
  children?: ReactNode
}

export function Tabs({ variant = 'underline', className, children, ...rest }: TabsProps) {
  const classes = ['tabs' + ' tabs--' + variant, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
