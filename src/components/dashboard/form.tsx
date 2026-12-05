import type { ReactNode } from "react";
import { Icon, cx } from "../ui";

/* Form field styles for the customer dashboard (uppercase labels, squarer inputs), sampled from its design. */

export const dashInput =
  "h-12 w-full rounded-md border border-forest/30 bg-white px-4 text-[0.95rem] text-charcoal placeholder:text-charcoal/40 transition-colors hover:border-forest/50 focus:border-forest focus:outline-none focus:ring-2 focus:ring-gold/50 aria-[invalid=true]:border-danger";

export function DashField({ label, htmlFor, error, hint, className, children }: { label: string; htmlFor: string; error?: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-2 block text-[0.68rem] font-semibold uppercase tracking-[0.06em] text-charcoal/80">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-charcoal/60">{hint}</p>}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-danger">
          <Icon name="alert" className="mt-0.5 h-4 w-4 flex-none" />
          {error}
        </p>
      )}
    </div>
  );
}

/** White dashboard card with the design's soft shadow. */
export const dashCard = cx("rounded-xl bg-white shadow-[0_1px_2px_rgba(15,36,24,0.04),0_10px_30px_-18px_rgba(15,36,24,0.2)]");
