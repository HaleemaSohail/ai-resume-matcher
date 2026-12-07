interface BrandLogoProps {
  showText?: boolean;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'on-linen' | 'on-navy' | 'hologram';
  subtitle?: string;
}

export function BrandLogo({
  showText = true,
  size = 'md',
  tone = 'on-navy',
  subtitle,
}: BrandLogoProps) {
  const iconSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-xl' : 'text-[17px]';
  const isOnLinen = tone === 'on-linen';
  const primaryText = isOnLinen ? 'text-[#0B1F3A]' : 'text-[#F4EFE1]';
  const accentText = isOnLinen ? 'text-[#C85A0B]' : 'text-[#F5B318]';
  const subText = isOnLinen ? 'text-[#445874]' : 'text-[#B9C8DE]';

  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <svg viewBox="0 0 48 48" className={iconSize} fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="hexOuterStroke" x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5B318" />
            <stop offset="52%" stopColor="#F4EFE1" />
            <stop offset="100%" stopColor="#C85A0B" />
          </linearGradient>
          <radialGradient id="coreDotGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#F5B318" />
            <stop offset="100%" stopColor="#C85A0B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Rounded Dark Navy Hexagon Emblem */}
        <path
          d="M21.8 4.4C23.16 3.62 24.84 3.62 26.2 4.4L39.6 12.14C40.96 12.92 41.8 14.37 41.8 15.94V31.42C41.8 32.99 40.96 34.44 39.6 35.22L26.2 42.96C24.84 43.74 23.16 43.74 21.8 42.96L8.4 35.22C7.04 34.44 6.2 32.99 6.2 31.42V15.94C6.2 14.37 7.04 12.92 8.4 12.14L21.8 4.4Z"
          fill="#0B1F3A"
          stroke="url(#hexOuterStroke)"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Inner deep-navy ring */}
        <circle cx="24" cy="23.7" r="9.2" fill="#132B4D" stroke="#F4EFE1" strokeOpacity="0.82" strokeWidth="1.2" />

        {/* Tilted golden orbital ring */}
        <ellipse
          cx="24"
          cy="23.7"
          rx="16.8"
          ry="5.8"
          transform="rotate(-24 24 23.7)"
          stroke="#F5B318"
          strokeWidth="1.65"
        />

        {/* Glowing gold core dot + orbital satellite nodes */}
        <circle cx="24" cy="23.7" r="6.8" fill="url(#coreDotGlow)" />
        <circle cx="24" cy="23.7" r="3.4" fill="#F5B318" stroke="#FEF3C7" strokeWidth="0.9" />
        <circle cx="37.4" cy="14.2" r="1.7" fill="#F5B318" />
        <circle cx="10.4" cy="33.2" r="1.4" fill="#F4EFE1" />
      </svg>

      {showText && (
        <div className="flex flex-col leading-none">
          <span className={`font-display ${textSize} font-bold tracking-[0.08em] ${primaryText} whitespace-nowrap`}>
            SMART <span className={accentText}>ATS</span>
          </span>
          {subtitle && (
            <span className={`text-[9.5px] font-mono uppercase tracking-[0.16em] ${subText} mt-0.5`}>
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
