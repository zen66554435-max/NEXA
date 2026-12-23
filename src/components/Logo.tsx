type Props = {
  className?: string;
  size?: number;
};

/** Gradient N + play mark drawn from the NEXA brand colours. */
export function LogoMark({ className = '', size = 36 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nexa-mark" x1="6" y1="10" x2="58" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF2D78" />
          <stop offset="0.5" stopColor="#8B3FE8" />
          <stop offset="1" stopColor="#FF8A3D" />
        </linearGradient>
      </defs>
      <path
        d="M13 45V19"
        stroke="url(#nexa-mark)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path
        d="M13 19L36 45V19"
        stroke="url(#nexa-mark)"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M40 20L55 32L40 44V20Z" fill="url(#nexa-mark)" />
    </svg>
  );
}

type WordmarkProps = {
  compact?: boolean;
  className?: string;
  light?: boolean;
};

export default function Logo({ compact = false, className = '', light = false }: WordmarkProps) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark size={compact ? 30 : 38} />
      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-display text-[22px] font-bold tracking-[0.18em] ${
              light ? 'text-white' : 'text-gradient'
            }`}
          >
            NEXA
          </span>
          <span className="mt-1 text-[8.5px] font-semibold uppercase tracking-[0.28em] text-gold-400/80">
            Short video
          </span>
        </div>
      )}
    </div>
  );
}
