import type { HTMLAttributes, ReactNode } from 'react'

interface PanelProps extends HTMLAttributes<HTMLElement> {
  title?: string
  action?: ReactNode
  children: ReactNode
  compact?: boolean
}

export function Panel({ title, action, children, className = '', compact, ...props }: PanelProps) {
  return (
    <section className={`panel ${compact ? 'panel--compact' : ''} ${className}`} {...props}>
      {(title || action) && (
        <div className="panel__header">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
