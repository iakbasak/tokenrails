import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Textarea.css'

/**
 * Textarea. Multi-line text entry, always inside a Field.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface TextareaProps extends Omit<ComponentPropsWithoutRef<'textarea'>, 'children'> {
  /** Content of the textarea. */
  children?: ReactNode
}

export function Textarea({ className, children, ...rest }: TextareaProps) {
  const classes = ['textarea', className].filter(Boolean).join(' ')
  return (
    <textarea className={classes} {...rest}>
      {children}
    </textarea>
  )
}
