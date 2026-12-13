export function AnchorMascot({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 220 240"
      role="img"
      aria-label="Pip the Dispatch Anchor, an illustrated Solana newsroom mascot"
    >
      <defs>
        <linearGradient id="pipCoat" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#134E4A" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient id="pipGlow" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
        </linearGradient>
      </defs>

      <ellipse cx="110" cy="218" rx="62" ry="10" fill="#0B1F24" opacity="0.18" />
      <circle cx="110" cy="78" r="58" fill="url(#pipGlow)" />

      {/* body / coat */}
      <path
        d="M54 118c8-28 34-46 56-46s48 18 56 46c8 26 10 72-4 92H58c-14-20-12-66-4-92Z"
        fill="url(#pipCoat)"
      />
      <path
        d="M88 120c8 18 14 46 14 74h16c0-28 6-56 14-74"
        fill="#F8FAFC"
        opacity="0.92"
      />
      <path d="M102 194h16v18c-3 8-13 8-16 0v-18Z" fill="#E2A03A" />

      {/* head */}
      <ellipse cx="110" cy="86" rx="46" ry="44" fill="#F5D0A9" />
      <ellipse cx="110" cy="96" rx="28" ry="18" fill="#F8C9A0" opacity="0.55" />

      {/* ears */}
      <path d="M70 58c-10-22 2-36 16-30 4 10 4 22 0 30-5 2-12 2-16 0Z" fill="#F5D0A9" />
      <path d="M150 58c10-22-2-36-16-30-4 10-4 22 0 30 5 2 12 2 16 0Z" fill="#F5D0A9" />
      <path d="M74 54c-5-12 1-20 8-16 2 6 2 12 0 16-3 1-6 1-8 0Z" fill="#F2A98A" />
      <path d="M146 54c5-12-1-20-8-16-2 6-2 12 0 16 3 1 6 1 8 0Z" fill="#F2A98A" />

      {/* hair tuft */}
      <path
        d="M96 48c6-16 18-22 28-18-2 8 2 14 8 16-12 2-24 6-36 2Z"
        fill="#0B1F24"
      />

      {/* eyes */}
      <ellipse cx="94" cy="84" rx="7" ry="8" fill="#0B1F24" />
      <ellipse cx="126" cy="84" rx="7" ry="8" fill="#0B1F24" />
      <circle cx="96" cy="81" r="2.2" fill="#F8FAFC" />
      <circle cx="128" cy="81" r="2.2" fill="#F8FAFC" />

      {/* smile + blush */}
      <path
        d="M98 104c6 8 18 8 24 0"
        fill="none"
        stroke="#C2410C"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <ellipse cx="82" cy="98" rx="7" ry="4" fill="#FB7185" opacity="0.35" />
      <ellipse cx="138" cy="98" rx="7" ry="4" fill="#FB7185" opacity="0.35" />

      {/* mic */}
      <rect x="156" y="128" width="10" height="46" rx="4" fill="#0B1F24" />
      <rect x="148" y="112" width="26" height="22" rx="10" fill="#E2A03A" />
      <circle cx="161" cy="123" r="4" fill="#FEF3C7" />

      {/* cue card */}
      <g transform="translate(28 150) rotate(-8)">
        <rect width="58" height="40" rx="6" fill="#F8FAFC" />
        <rect x="8" y="10" width="42" height="4" rx="2" fill="#99F6E4" />
        <rect x="8" y="18" width="34" height="4" rx="2" fill="#5EEAD4" />
        <rect x="8" y="26" width="28" height="4" rx="2" fill="#14B8A6" />
      </g>
    </svg>
  );
}
