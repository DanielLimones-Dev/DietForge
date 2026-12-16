'use client';

import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  subtitle?: string;
  maxWidthClass?: string;
  titleId?: string;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  subtitle,
  maxWidthClass = 'max-w-2xl',
  titleId = 'universal-modal-title',
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    const previousBodyPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - root.clientWidth;

    root.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      root.style.overflow = previousRootOverflow;
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.paddingRight = previousBodyPaddingRight;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${maxWidthClass} max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--clinical-line)] bg-[var(--clinical-surface)] text-[var(--clinical-text)] p-5 shadow-2xl grid gap-4`}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--clinical-primary)]">
                {eyebrow}
              </p>
            )}
            <h3 id={titleId} className="text-lg font-bold text-[var(--clinical-text)]">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-[var(--clinical-muted)] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            aria-label={`Cerrar ${title}`}
            onClick={onClose}
            className="admin-manage-btn shrink-0"
          >
            <X size={15} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
