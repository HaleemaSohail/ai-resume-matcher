const PARTICLES = [
  { left: '7%', top: '16%', size: 3, color: 'bg-[#F5B318]/45', delay: '0s', duration: '6s' },
  { left: '16%', top: '42%', size: 2.5, color: 'bg-[#0B1F3A]/20', delay: '1.1s', duration: '5.2s' },
  { left: '25%', top: '78%', size: 3, color: 'bg-[#C85A0B]/35', delay: '0.6s', duration: '7s' },
  { left: '38%', top: '18%', size: 2, color: 'bg-[#0B1F3A]/20', delay: '2.2s', duration: '5.8s' },
  { left: '52%', top: '84%', size: 2.5, color: 'bg-[#F5B318]/40', delay: '1.5s', duration: '6.4s' },
  { left: '66%', top: '14%', size: 2.5, color: 'bg-[#0B1F3A]/20', delay: '0.4s', duration: '4.9s' },
  { left: '78%', top: '46%', size: 3, color: 'bg-[#C85A0B]/35', delay: '1.9s', duration: '6.8s' },
  { left: '89%', top: '22%', size: 2.5, color: 'bg-[#0B1F3A]/20', delay: '0.8s', duration: '5.5s' },
  { left: '94%', top: '76%', size: 2.5, color: 'bg-[#F5B318]/40', delay: '1.3s', duration: '5.9s' },
];

export function CosmicBackdrop() {
  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-0"
      aria-hidden="true"
    >
      {/* Warm Cream Parchment (#F4EFE1) with subtle Navy (#0B1F3A), Gold (#F5B318) & Burnt Orange (#C85A0B) atmospheric washes */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 50% at 14% 18%, rgba(245, 179, 24, 0.11), transparent 60%), radial-gradient(ellipse 62% 52% at 88% 16%, rgba(11, 31, 58, 0.06), transparent 58%), radial-gradient(ellipse 55% 42% at 54% 92%, rgba(200, 90, 11, 0.07), transparent 60%), #F4EFE1',
        }}
      />

      {/* Subtle Architectural Blueprint & Orbital Geometry */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.38]"
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <ellipse
          cx="1280"
          cy="210"
          rx="280"
          ry="74"
          fill="none"
          stroke="#0B1F3A"
          strokeOpacity="0.09"
          strokeWidth="1"
          transform="rotate(-14 1280 210)"
        />
        <ellipse
          cx="1280"
          cy="210"
          rx="210"
          ry="52"
          fill="none"
          stroke="#C85A0B"
          strokeOpacity="0.14"
          strokeWidth="0.9"
          strokeDasharray="4 8"
          transform="rotate(-14 1280 210)"
        />
        <circle
          cx="230"
          cy="740"
          r="190"
          fill="none"
          stroke="#0B1F3A"
          strokeOpacity="0.07"
          strokeWidth="1"
          strokeDasharray="6 10"
        />

        <g stroke="#0B1F3A" strokeOpacity="0.07" strokeWidth="1" fill="none">
          <path d="M 0 110 L 150 110 L 210 170 L 210 720 L 150 780 L 0 780" />
          <path d="M 1600 110 L 1450 110 L 1390 170 L 1390 720 L 1450 780 L 1600 780" />
          <line x1="210" y1="170" x2="1390" y2="170" strokeDasharray="4 12" />
          <line x1="210" y1="720" x2="1390" y2="720" strokeDasharray="4 12" />
        </g>
      </svg>

      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className={`absolute rounded-full ${p.color} animate-float-particle`}
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
    </div>
  );
}
