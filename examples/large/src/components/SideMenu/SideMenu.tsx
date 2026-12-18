import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './SideMenu.css'

/**
 * SideMenu. The app's main navigation on the left of every app page.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface SideMenuProps extends Omit<ComponentPropsWithoutRef<'aside'>, 'children'> {
  /** Content of the sidemenu. */
  children?: ReactNode
}

export function SideMenu({ className, children, ...rest }: SideMenuProps) {
  const classes = ['side-menu', className].filter(Boolean).join(' ')
  return (
    <aside className={classes} {...rest}>
      {children}
    </aside>
  )
}
