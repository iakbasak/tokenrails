import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Skeleton.css'

/**
 * Skeleton. A placeholder shaped like the content while it loads.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface SkeletonProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Shape of the skeleton. Default: text. */
  shape?: 'text' | 'rect' | 'circle'
  /** Content of the skeleton. */
  children?: ReactNode
}

export function Skeleton({ shape = 'text', className, children, ...rest }: SkeletonProps) {
  const classes = ['skeleton' + ' skeleton--' + shape, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
