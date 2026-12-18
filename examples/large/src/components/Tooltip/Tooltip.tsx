import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Tooltip.css'

/**
 * Tooltip. A short label for an icon or truncated text, on hover and focus.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface TooltipProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Placement of the tooltip. Default: top. */
  placement?: 'top' | 'bottom' | 'left' | 'right'
  /** Content of the tooltip. */
  children?: ReactNode
}

export function Tooltip({ placement = 'top', className, children, ...rest }: TooltipProps) {
  const classes = ['tooltip' + ' tooltip--' + placement, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
