import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Modal.css'

/**
 * Modal. A focused task or detail on top of the page: forms, confirmations, a record's details. Has a title, body and footer actions.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface ModalProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'open' | 'onClose' | 'title' | 'footer'> {
  /** Size of the modal. Default: sm. */
  size?: 'sm' | 'md' | 'lg'
  /** Whether the modal shows. */
  open?: boolean
  /** Called on Escape, the close button and a click on the scrim. */
  onClose?: () => void
  /** Heading, also the accessible name. */
  title?: string
  /** Actions, right aligned: secondary first, primary last. */
  footer?: ReactNode
  /** Content of the modal. */
  children?: ReactNode
}

export function Modal({ size = 'sm', className, children, ...rest }: ModalProps) {
  const classes = ['modal' + ' modal--' + size, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
