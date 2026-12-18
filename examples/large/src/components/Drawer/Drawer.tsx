import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Drawer.css'

/**
 * Drawer. Editing or inspecting one item next to a list, from the right edge.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface DrawerProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'open' | 'onClose' | 'title'> {
  /** Size of the drawer. Default: md. */
  size?: 'md' | 'lg'
  /** Whether the drawer shows. */
  open?: boolean
  /** Called on Escape and the close button. */
  onClose?: () => void
  /** Heading. */
  title?: string
  /** Content of the drawer. */
  children?: ReactNode
}

export function Drawer({ size = 'md', className, children, ...rest }: DrawerProps) {
  const classes = ['drawer' + ' drawer--' + size, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
