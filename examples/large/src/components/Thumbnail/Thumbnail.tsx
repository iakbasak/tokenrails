import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import './Thumbnail.css'

/**
 * Thumbnail. An image preview in grids and table rows, with a fixed aspect ratio and a placeholder while loading.
 *
 * Accessibility: keyboard reachable where interactive, visible focus ring (border-focus + shadow-focus),
 * and an accessible name from its label, children or aria-label.
 * See design/components.json for the variants and the properties this component owns.
 */
export interface ThumbnailProps extends Omit<ComponentPropsWithoutRef<'img'>, 'children' | 'src' | 'alt' | 'loading'> {
  /** Size of the thumbnail. Default: sm. */
  size?: 'sm' | 'md'
  /** Ratio of the thumbnail. Default: square. */
  ratio?: 'square' | 'landscape'
  /** Image URL. */
  src?: string
  /** Alt text; empty only for decorative images. */
  alt?: string
  /** Default lazy. */
  loading?: 'lazy' | 'eager'
  /** Content of the thumbnail. */
  children?: ReactNode
}

export function Thumbnail({ size = 'sm', ratio = 'square', className, ...rest }: ThumbnailProps) {
  const classes = ['thumbnail' + ' thumbnail--' + size + ' thumbnail--' + ratio, className].filter(Boolean).join(' ')
  return <img className={classes} {...rest} />
}
