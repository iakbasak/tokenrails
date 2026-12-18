import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Avatar.css'

/**
 * Avatar. A person or team, with initials when there is no image.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface AvatarProps extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  /** Size of the avatar. Default: sm. */
  size?: 'sm' | 'md' | 'lg'
  /** Content of the avatar. */
  children?: ReactNode
}

export function Avatar({ size = 'sm', className, children, ...rest }: AvatarProps) {
  const classes = ['avatar' + ' avatar--' + size, className].filter(Boolean).join(' ')
  return (
    <span className={classes} {...rest}>
      {children}
    </span>
  )
}
