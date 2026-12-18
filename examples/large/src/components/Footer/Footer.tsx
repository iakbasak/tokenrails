import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Footer.css'

/**
 * Footer. The bottom of every app page: version, links to help and status.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface FooterProps extends Omit<ComponentPropsWithoutRef<'footer'>, 'children'> {
  /** Content of the footer. */
  children?: ReactNode
}

export function Footer({ className, children, ...rest }: FooterProps) {
  const classes = ['footer', className].filter(Boolean).join(' ')
  return (
    <footer className={classes} {...rest}>
      {children}
    </footer>
  )
}
