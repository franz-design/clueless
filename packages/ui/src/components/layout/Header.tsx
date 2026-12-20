import { cn } from '@clueless/ui/lib/utils'
import * as React from 'react'

interface HeaderProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode
  left?: React.ReactNode
  right?: React.ReactNode
}

/**
 * Below `lg`, the three slots sit in a grid row so they never overlap on narrow screens.
 * From `lg` up, left and right float over the centred content.
 */
export function Header({ className, children, left, right, ...props }: HeaderProps) {
  return (
    <header
      className={cn(
        'relative grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 p-4 lg:flex lg:justify-center',
        className,
      )}
      {...props}
    >
      {left != null
        ? (
            <div className="col-start-1 row-start-1 flex min-w-0 items-center justify-self-start lg:absolute lg:left-4 lg:top-1/2 lg:-translate-y-1/2">
              {left}
            </div>
          )
        : null}
      <div className="col-start-2 row-start-1">{children}</div>
      {right != null
        ? (
            <div className="col-start-3 row-start-1 justify-self-end lg:absolute lg:right-4 lg:top-4">
              {right}
            </div>
          )
        : null}
    </header>
  )
}
