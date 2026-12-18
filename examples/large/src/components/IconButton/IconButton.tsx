import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './IconButton.css'

/**
 * IconButton. An action shown as an icon only, with an aria-label: close, more, edit in table rows.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface IconButtonProps extends Omit<ComponentPropsWithoutRef<'button'>, 'children'> {
  /** Variant of the iconbutton. Default: secondary. */
  variant?: 'secondary' | 'tertiary'
  /** Size of the iconbutton. Default: sm. */
  size?: 'sm' | 'md'
  /** Content of the iconbutton. */
  children?: ReactNode
}

export function IconButton({ variant = 'secondary', size = 'sm', className, children, ...rest }: IconButtonProps) {
  const classes = ['icon-button' + ' icon-button--' + variant + ' icon-button--' + size, className].filter(Boolean).join(' ')
  return (
    <button className={classes} {...rest}>
      {children}
    </button>
  )
}
