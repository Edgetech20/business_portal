import type { ComponentProps } from "react";

type Props = ComponentProps<"button"> & { loading?: boolean; loadingLabel?: string };

const SHAPE = "inline-flex h-9.5 shrink-0 items-center justify-center gap-2 rounded-control px-4 text-cell font-medium whitespace-nowrap transition-colors duration-150";

/** Also used on links that look like buttons. */
export const buttonClass = `${SHAPE} bg-primary text-white hover:bg-primary-deep active:bg-navy disabled:bg-ink-meta`;
export const secondaryClass = `${SHAPE} border border-field bg-canvas text-ink-list hover:bg-chrome active:bg-band`;

export function Button({ loading = false, loadingLabel, disabled, className = "", children, ...props }: Props) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`${buttonClass} ${className}`}
    >
      {loading && (
        <svg viewBox="0 0 20 20" className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true">
          <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="34 50" strokeLinecap="round" />
        </svg>
      )}
      {loading ? (loadingLabel ?? children) : children}
    </button>
  );
}
