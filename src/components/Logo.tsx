import { useId } from 'react';
import { BRAND } from '@/lib/brand';

/**
 * The mark: a heartbeat line that rises and strikes a spark.
 * "Keep alive" (the pulse) + "spark" (what it protects).
 * The line uses currentColor, so it is navy on light backgrounds and white on night.
 */
export const LogoMark = ({ className = 'h-8 w-8' }: { className?: string }) => {
  const id = useId();
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="20" y1="24" x2="38" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FF5A1F" />
          <stop offset="1" stopColor="#FFC233" />
        </linearGradient>
      </defs>
      <path
        d="M2 27H9L11.5 31L15 17L18.5 29L24.6 18.4"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="28" cy="15" r="3.4" fill={`url(#${id})`} />
      <g stroke={`url(#${id})`} strokeWidth="2.6" strokeLinecap="round">
        <path d="M28 8.5V4.5" />
        <path d="M32.6 10.4L35.4 7.6" />
        <path d="M34.5 15H38.5" />
        <path d="M32.6 19.6L35.4 22.4" />
        <path d="M23.4 10.4L20.6 7.6" />
      </g>
    </svg>
  );
};

export const Logo = ({ className = '', size = 'md' }: { className?: string; size?: 'md' | 'lg' }) => (
  <span className={`inline-flex items-center gap-2 ${className}`}>
    <LogoMark className={size === 'lg' ? 'h-10 w-10' : 'h-7 w-7'} />
    <span className={`font-display font-semibold tracking-tight ${size === 'lg' ? 'text-2xl' : 'text-lg'}`}>
      {BRAND.name}
    </span>
  </span>
);
