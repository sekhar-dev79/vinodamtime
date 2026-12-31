import React, { useState } from 'react';
import { AVATAR_PRESETS, resolveAvatarPreset } from '@vinodam/config';
import { Check, Loader2, X } from 'lucide-react';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'accent' | 'paper';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary: 'vt-btn',
      // The same button cut from the card's paper, for actions that stand beside the main one
      paper: 'vt-btn vt-btn-paper',
      accent:
        'bg-[var(--vt-accent)] text-[var(--vt-accent-fg)] hover:brightness-105 shadow-sm border border-transparent rounded-[var(--vt-radius-btn)]',
      secondary:
        'bg-[var(--vt-surface-muted)] text-[var(--vt-fg)] hover:bg-[color-mix(in_srgb,var(--vt-fg)_13%,var(--vt-surface-muted))] border border-[var(--vt-border)] rounded-[var(--vt-radius-btn)]',
      outline:
        'bg-transparent text-[var(--vt-fg)] border border-[var(--vt-border-strong)] hover:bg-[var(--vt-surface-muted)] rounded-[var(--vt-radius-btn)]',
      ghost: 'bg-transparent text-[var(--vt-fg)] hover:bg-[var(--vt-surface-muted)] border border-transparent rounded-[var(--vt-radius-btn)]',
      danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] border border-transparent shadow-sm rounded-[var(--vt-radius-btn)]',
    };
    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'min-h-[36px] px-3 py-1.5 text-xs sm:text-sm gap-1.5',
      md: 'min-h-[44px] px-4 py-2 text-sm sm:text-base gap-2',
      lg: 'min-h-[50px] px-6 py-3 text-base sm:text-lg gap-2.5',
    };
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        data-btn={variant}
        className={cn(
          'inline-flex items-center justify-center font-bold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vt-bg)] disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.98] whitespace-nowrap',
          variants[variant],
          sizes[size],
          className,
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div
    className={cn(
      'vt-card text-[var(--vt-fg)]',
      className,
    )}
    {...props}
  />
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'accent';
}

export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', className, ...props }) => {
  const tones: Record<NonNullable<BadgeProps['tone']>, string> = {
    neutral: 'bg-[var(--vt-surface-muted)] text-[var(--vt-fg-muted)] border-[var(--vt-border)]',
    primary: 'bg-[color-mix(in_srgb,var(--vt-primary)_15%,transparent)] text-[var(--vt-primary)] border-[color-mix(in_srgb,var(--vt-primary)_30%,transparent)]',
    accent: 'bg-[color-mix(in_srgb,var(--vt-accent)_15%,transparent)] text-[var(--vt-accent)] border-[color-mix(in_srgb,var(--vt-accent)_30%,transparent)]',
    success: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    warning: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
    danger: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide',
        tones[tone],
        className,
      )}
      {...props}
    />
  );
};

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, className, ...props }, ref) => {
    const inputId = id ?? (label ? `vt-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-sm font-semibold text-[var(--vt-fg)]">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error && inputId ? `${inputId}-err` : hint && inputId ? `${inputId}-hint` : undefined}
          className={cn(
            'min-h-[44px] w-full rounded-xl border bg-[var(--vt-bg)] px-3.5 py-2 text-base text-[var(--vt-fg)] placeholder:text-[var(--vt-fg-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]',
            error ? 'border-[#DC2626]' : 'border-[var(--vt-border-strong)]',
            className,
          )}
          {...props}
        />
        {error && (
          <span id={inputId ? `${inputId}-err` : undefined} role="alert" className="text-xs font-medium text-[#DC2626]">
            {error}
          </span>
        )}
        {!error && hint && (
          <span id={inputId ? `${inputId}-hint` : undefined} className="text-xs text-[var(--vt-fg-muted)]">
            {hint}
          </span>
        )}
      </div>
    );
  },
);
Input.displayName = 'Input';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select: React.FC<SelectProps> = ({ label, error, id, className, children, ...props }) => {
  const selectId = id ?? (label ? `vt-sel-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={selectId} className="text-sm font-semibold text-[var(--vt-fg)]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={cn(
          'h-[44px] w-full rounded-xl border border-[var(--vt-border-strong)] bg-[var(--vt-bg)] px-3 py-0 leading-normal text-sm sm:text-base text-[var(--vt-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      {error && <span className="text-xs font-medium text-[#DC2626]">{error}</span>}
    </div>
  );
};

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}

export const Switch: React.FC<SwitchProps> = ({ checked, onChange, label, description, disabled }) => (
  <label
    className={cn(
      'flex items-center justify-between gap-3 select-none',
      disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
    )}
  >
    {(label || description) && (
      <span className="flex flex-col">
        {label && <span className="text-sm font-semibold text-[var(--vt-fg)]">{label}</span>}
        {description && <span className="text-xs text-[var(--vt-fg-muted)]">{description}</span>}
      </span>
    )}
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]',
        checked ? 'border-transparent bg-[var(--vt-primary)]' : 'border-[var(--vt-fg-muted)] bg-transparent',
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 transform rounded-full transition-transform',
          checked ? 'translate-x-[1.35rem] bg-[var(--vt-primary-fg)]' : 'translate-x-0.5 bg-[var(--vt-fg-muted)]',
        )}
      />
    </button>
  </label>
);

export interface AvatarProps {
  avatarId: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

/** Which of the theme's three colours stands behind a character */
const toneOf = (id: string): number => (AVATAR_PRESETS.findIndex((a) => a.id === id) % 3) + 1;

export const Avatar: React.FC<AvatarProps> = ({ avatarId, size = 'md', className }) => {
  const preset = resolveAvatarPreset(avatarId);
  const [imgFailed, setImgFailed] = useState(false);
  const sizes = {
    sm: 'h-8 w-8 text-base',
    md: 'h-10 w-10 text-xl',
    lg: 'h-12 w-12 text-2xl',
    xl: 'h-16 w-16 text-3xl',
  };
  return (
    <span
      role="img"
      aria-label={preset.label}
      data-tone={toneOf(preset.id)}
      data-big={size === 'xl' || size === 'lg' || undefined}
      className={cn(
        'vt-avatar relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full text-white shadow-sm ring-2 ring-white/50',
        sizes[size],
        className,
      )}
    >
      <span className="vt-avatar-bg" aria-hidden="true" />
      {!imgFailed ? (
        <img
          src={preset.image}
          alt={preset.label}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="relative h-full w-full object-cover object-top"
        />
      ) : (
        <span className="relative" aria-hidden="true">{preset.emoji}</span>
      )}
    </span>
  );
};

export interface AvatarPickerProps {
  value: string;
  onChange: (avatarId: string) => void;
}

export const AvatarPicker: React.FC<AvatarPickerProps> = ({ value, onChange }) => {
  const resolvedValue = resolveAvatarPreset(value).id;
  return (
    <div
      className="grid grid-cols-4 sm:grid-cols-6 gap-2"
      role="radiogroup"
      aria-label="Choose an anime character avatar"
    >
      {AVATAR_PRESETS.map((a) => {
        const selected = resolvedValue === a.id;
        return (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={a.label}
            onClick={() => onChange(a.id)}
            className={cn(
              'relative flex flex-col items-center justify-center gap-1 rounded-2xl border-2 p-1.5 sm:p-2 transition-all hover:scale-[1.03] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]',
              selected
                ? 'border-[var(--vt-primary)] bg-[color-mix(in_srgb,var(--vt-primary)_12%,transparent)] shadow-sm'
                : 'border-[var(--vt-border)] bg-[var(--vt-surface)] hover:border-[var(--vt-border-strong)]',
            )}
          >
            <span
              data-tone={toneOf(a.id)}
              data-big={selected || undefined}
              className="vt-avatar relative flex h-12 w-12 sm:h-14 sm:w-14 overflow-hidden items-center justify-center rounded-full shadow-sm ring-2 ring-white/70"
            >
              <span className="vt-avatar-bg" aria-hidden="true" />
              <img
                src={a.image}
                alt={a.label}
                loading="lazy"
                decoding="async"
                className="relative h-full w-full object-cover object-top"
              />
            </span>
            <span className="text-[11px] font-bold text-[var(--vt-fg)] truncate max-w-full">
              {a.label}
            </span>
            {selected && (
              <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--vt-primary)] text-[var(--vt-primary-fg)] shadow">
                <Check className="h-3 w-3" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const Dialog: React.FC<DialogProps> = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div
      className="!m-0 fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-[calc(100vw-1.5rem)] sm:max-w-lg overflow-y-auto overflow-x-hidden vt-card p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="vt-heading text-xl font-extrabold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[var(--vt-fg-muted)] hover:bg-[var(--vt-surface-muted)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const ProgressBar: React.FC<{ value: number; max: number; label?: string; className?: string }> = ({
  value,
  max,
  label,
  className,
}) => {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  return (
    <div className={cn('w-full', className)}>
      {label && (
        <div className="mb-1 flex justify-between text-xs font-medium text-[var(--vt-fg-muted)]">
          <span>{label}</span>
          <span>{pct}%</span>
        </div>
      )}
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--vt-surface-muted)]"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div
          className="h-full rounded-full bg-[var(--vt-primary)] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('animate-pulse rounded-xl bg-[var(--vt-surface-muted)]', className)} aria-hidden="true" />
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--vt-border-strong)] bg-[var(--vt-surface)] px-6 py-12 text-center">
    {icon && <div className="mb-3 text-[var(--vt-primary)]">{icon}</div>}
    <h3 className="text-lg font-bold text-[var(--vt-fg)]">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-[var(--vt-fg-muted)]">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{ title?: string; message: string; onRetry?: () => void }> = ({
  title = 'Something went wrong',
  message,
  onRetry,
}) => (
  <div role="alert" className="rounded-2xl border border-[#DC2626]/40 bg-[#DC2626]/5 p-6 text-center">
    <h3 className="text-base font-bold text-[#DC2626]">{title}</h3>
    <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">{message}</p>
    {onRetry && (
      <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);
