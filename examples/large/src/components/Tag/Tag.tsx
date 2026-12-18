import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Tag.css'

/**
 * Tag. A removable label: filters, keywords, categories.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface TagProps extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  /** Removable of the tag. Default: true. */
  removable?: 'true' | 'false'
  /** Content of the tag. */
  children?: ReactNode
}

export function Tag({ removable = 'true', className, children, ...rest }: TagProps) {
  const classes = ['tag' + ' tag--' + removable, className].filter(Boolean).join(' ')
  return (
    <span className={classes} {...rest}>
      {children}
    </span>
  )
}
