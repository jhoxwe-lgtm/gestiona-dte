import * as React from 'react'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'secondary'
    | 'warning'
    | 'destructive'
    | 'success'
    | 'neon'
}

const variantClasses: Record<NonNullable<BadgeProps['variant']>, string> = {
  default:
    'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] border border-[var(--accent-primary-border)]',
  neon: 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] border border-[var(--accent-primary-border)]',
  secondary:
    'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]',
  warning:
    'bg-[var(--status-warning-soft)] text-[var(--status-warning-text)] border border-[var(--status-warning-border)]',
  destructive:
    'bg-[var(--accent-coral-soft)] text-[var(--accent-coral)] border border-[var(--accent-coral-border)]',
  success:
    'bg-[var(--status-success-soft)] text-[var(--status-success-text)] border border-[var(--status-success-border)]',
}

export function Badge({
  className = '',
  variant = 'default',
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium tracking-tight whitespace-nowrap ${variantClasses[variant]} ${className}`}
      {...props}
    />
  )
}
