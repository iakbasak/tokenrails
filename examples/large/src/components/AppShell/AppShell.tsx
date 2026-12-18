import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './AppShell.css'

/**
 * AppShell. The layout of every app page: TopNav, SideMenu, the page and Footer. Every new page renders inside it.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface AppShellProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'active'> {
  /** The side menu item to highlight. Add a new page to SideMenu items first. */
  active?: 'projects' | 'media' | 'settings' | 'members'
  /** Content of the appshell. */
  children?: ReactNode
}

export function AppShell({ className, children, ...rest }: AppShellProps) {
  const classes = ['app-shell', className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
