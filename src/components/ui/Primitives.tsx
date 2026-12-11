import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B4C7E] dark:focus-visible:outline-[#6C9BFF] disabled:opacity-45 disabled:pointer-events-none cursor-pointer';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#2B4C7E] text-white hover:bg-[#223D66] dark:bg-[#4F7AC2] dark:hover:bg-[#3F68AE] shadow-sm',
    secondary:
      'bg-white text-[#171A1F] border border-[#DEDBD2] hover:bg-[#F2EFE8] dark:bg-[#1E242D] dark:text-[#F1F3F6] dark:border-[#2E3642] dark:hover:bg-[#262E3A]',
    ghost:
      'bg-transparent text-[#4A5362] hover:bg-[#ECE9E0] hover:text-[#171A1F] dark:text-[#A3AEBE] dark:hover:bg-[#232A34] dark:hover:text-[#F1F3F6]',
    danger:
      'bg-[#DC2626] text-white hover:bg-[#B91C1C] dark:bg-[#EF4444] dark:hover:bg-[#DC2626]',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-sm min-h-[36px]',
    md: 'px-4 py-2 text-sm min-h-[44px]',
    lg: 'px-5 py-2.5 text-base min-h-[48px]',
  };

  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {children}
    </button>
  );
};

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  className = '',
  children,
  ...props
}) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`inline-flex items-center justify-center rounded-xl min-w-[44px] min-h-[44px] text-[#4A5362] hover:bg-[#ECE9E0] hover:text-[#171A1F] dark:text-[#A3AEBE] dark:hover:bg-[#232A34] dark:hover:text-[#F1F3F6] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B4C7E] cursor-pointer ${className}`}
    {...props}
  >
    {children}
  </button>
);

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...props
}) => (
  <div
    className={`rounded-2xl bg-white border border-[#E6E3DA] dark:bg-[#1A1F26] dark:border-[#2A313C] ${className}`}
    {...props}
  >
    {children}
  </div>
);

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full ${maxWidthClass} rounded-2xl bg-white border border-[#E6E3DA] dark:bg-[#1A1F26] dark:border-[#2A313C] shadow-xl p-6 max-h-[90vh] overflow-y-auto outline-none`}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#ECE9E0] dark:border-[#2A313C]">
          <h2 id="modal-title" className="text-lg font-bold tracking-tight">
            {title}
          </h2>
          <IconButton label="Close dialog" onClick={onClose}>
            <X className="w-5 h-5" />
          </IconButton>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
};

export interface TabOption<T extends string> {
  value: T;
  label: string;
  done?: boolean;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = 'Tabs',
}: {
  options: TabOption<T>[];
  value: T;
  onChange: (val: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#ECE9E0] dark:bg-[#1F252E]"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B4C7E] ${
              active
                ? 'bg-white text-[#171A1F] shadow-sm dark:bg-[#2B3340] dark:text-[#F1F3F6]'
                : 'text-[#555E6B] hover:text-[#171A1F] dark:text-[#9AA5B5] dark:hover:text-[#F1F3F6]'
            }`}
          >
            <span>{opt.label}</span>
            {opt.done && (
              <svg
                className="w-4 h-4 text-[#0D9488] dark:text-[#2DD4BF]"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-label="Solved"
              >
                <path
                  fillRule="evenodd"
                  d="M16.704 5.29a1 1 0 010 1.42l-7.5 7.5a1 1 0 01-1.414 0l-3.5-3.5a1 1 0 111.414-1.42l2.793 2.794 6.793-6.794a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
}

export const ProgressBar: React.FC<{ value: number; max: number; label?: string }> = ({
  value,
  max,
  label,
}) => {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div
      className="w-full h-2 rounded-full bg-[#ECE9E0] dark:bg-[#252C37] overflow-hidden"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label ?? 'Puzzle progress'}
    >
      <div
        className="h-full bg-[#2B4C7E] dark:bg-[#4F7AC2] transition-transform duration-200 origin-left"
        style={{ transform: `scaleX(${pct / 100})` }}
      />
    </div>
  );
};

export const Toast: React.FC<{
  message: string | null;
  tone?: 'info' | 'success' | 'warning';
  onDismiss: () => void;
}> = ({ message, tone = 'info', onDismiss }) => {
  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(onDismiss, 3200);
    return () => window.clearTimeout(id);
  }, [message, onDismiss]);

  if (!message) return null;

  const toneClasses =
    tone === 'success'
      ? 'bg-[#0D9488] text-white'
      : tone === 'warning'
        ? 'bg-[#D97706] text-white'
        : 'bg-[#171A1F] text-white dark:bg-[#2B3340]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl text-sm font-medium shadow-lg flex items-center gap-3 max-w-[92vw] ${toneClasses}`}
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="opacity-80 hover:opacity-100 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
