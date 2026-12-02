/** Empty-state illustration: the logo's spark, unlit, with a little "z". */
export const SleepingSpark = ({ className = 'h-16 w-16' }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
    <path d="M6 44h11l4 6 5.5-22 5.5 19 9-16" stroke="#C3CAD6" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="45" cy="26" r="5" fill="#C3CAD6" />
    <g stroke="#DDE2EA" strokeWidth="3" strokeLinecap="round">
      <path d="M45 15v-5" />
      <path d="M52.5 18.5l3.5-3.5" />
      <path d="M37.5 18.5l-3.5-3.5" />
    </g>
    <text x="52" y="44" fill="#9AA3B2" fontSize="11" fontStyle="italic" fontFamily="'Fraunces Variable', serif">z</text>
    <text x="57" y="36" fill="#B5BDCA" fontSize="8" fontStyle="italic" fontFamily="'Fraunces Variable', serif">z</text>
  </svg>
);
