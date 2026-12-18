import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Link.css'

/**
 * Link. Navigation inside text and tables.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface LinkProps extends Omit<ComponentPropsWithoutRef<'a'>, 'children'> {
  /** Variant of the link. Default: default. */
  variant?: 'default' | 'subtle'
  /** Content of the link. */
  children?: ReactNode
}

export function Link({ variant = 'default', className, children, ...rest }: LinkProps) {
  const classes = ['link' + ' link--' + variant, className].filter(Boolean).join(' ')
  return (
    <a className={classes} {...rest}>
      {children}
    </a>
  )
}
