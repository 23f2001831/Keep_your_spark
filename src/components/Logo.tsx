/** A heartbeat line: the app's one idea, drawn once. */
export const Logo = ({ className = '' }: { className?: string }) => (
  <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className}`}>
    <svg viewBox="0 0 28 16" className="h-4 w-7 text-primary" fill="none" aria-hidden="true">
      <path
        d="M1 9h6l2.5-6 4 11 3-8 2 3H27"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    KeepAlive
  </span>
);
