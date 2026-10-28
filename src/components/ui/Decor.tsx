export function Sprig({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className={className} aria-hidden="true">
      <path d="M32 60C32 44 30 30 34 6" />
      <path d="M32 44c-7-2-12-8-12-15 7 1 11 7 12 15Z" />
      <path d="M33 32c6-2 11-8 11-15-7 1-10 7-11 15Z" />
      <path d="M33 20c-5-1-8-6-8-11 5 1 8 5 8 11Z" />
      <circle cx="34.5" cy="5" r="2.5" />
    </svg>
  );
}

export function FloralDivider({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 text-sage ${className}`} aria-hidden="true">
      <span className="h-px w-12 bg-gradient-to-r from-transparent to-sage/60" />
      <Sprig className="h-6 w-6 rotate-90" />
      <span className="h-px w-12 bg-gradient-to-l from-transparent to-sage/60" />
    </div>
  );
}

export function Monogram({ className = "" }: { className?: string }) {
  return (
    <span className={`font-serif italic tracking-tight ${className}`}>
      N<span className="mx-0.5 text-terracotta">&amp;</span>M
    </span>
  );
}
