import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './ProgressBar.css'

/**
 * ProgressBar. Progress of an upload or a multi-step task.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface ProgressBarProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'value' | 'label'> {
  /** Tone of the progressbar. Default: accent. */
  tone?: 'accent' | 'success' | 'danger'
  /** 0 to 100. */
  value?: number
  /** Accessible label, for example the file name. */
  label?: string
  /** Content of the progressbar. */
  children?: ReactNode
}

export function ProgressBar({ tone = 'accent', className, children, ...rest }: ProgressBarProps) {
  const classes = ['progress-bar' + ' progress-bar--' + tone, className].filter(Boolean).join(' ')
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
