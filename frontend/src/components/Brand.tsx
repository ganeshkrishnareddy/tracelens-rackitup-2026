import { cn } from "./ui";

export function LensMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={cn("h-8 w-8", className)} aria-hidden="true">
      <rect width="40" height="40" rx="9" fill="#0B1220" />
      <circle cx="18" cy="18" r="8.5" stroke="#5EEAD4" strokeWidth="2" />
      <circle cx="18" cy="18" r="2.4" fill="#5EEAD4" />
      <path d="M24.3 24.3L31 31" stroke="#5EEAD4" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M9.5 18h4.6M22 18h4.6M18 9.5v4.6M18 22v4.6" stroke="#0E7C6B" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ subtitle = false, className }: { subtitle?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LensMark />
      <div className="leading-none">
        <p className="font-display text-[17px] font-semibold tracking-tight text-ink">
          Trace<span className="text-accent">Lens</span>
        </p>
        {subtitle && (
          <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            Evidence-first detection
          </p>
        )}
      </div>
    </div>
  );
}
