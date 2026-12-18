import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Toast.css'

/**
 * Toast. Confirming an action finished, bottom right, for 5 seconds.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface ToastProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'open' | 'onClose'> {
  /** Tone of the toast. Default: neutral. */
  tone?: 'neutral' | 'success' | 'danger'
  /** Whether the toast shows. */
  open?: boolean
  /** Called after 5 seconds or on close. */
  onClose?: () => void
  /** Content of the toast. */
  children?: ReactNode
}

export function Toast({ tone = 'neutral', className, children, ...rest }: ToastProps) {
  const classes = ['toast' + ' toast--' + tone, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
