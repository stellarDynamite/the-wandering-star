interface LyraPortraitProps {
  className?: string;
  celebrating?: boolean;
}

/**
 * Custom anime-inspired SVG portrait of Lyra, Apprentice Stargazer.
 */
export function LyraPortrait({
  className = 'h-20 w-20',
  celebrating = false,
}: LyraPortraitProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-label="Lyra, Apprentice Stargazer"
      className={className}
    >
      <defs>
        <radialGradient id="lyraGlow" cx="50%" cy="45%" r="50%">
          <stop
            offset="0%"
            stopColor="#F4D89A"
            stopOpacity={celebrating ? '0.55' : '0.35'}
          />
          <stop offset="65%" stopColor="#38BDF8" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#090D1F" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lyraHood" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1B2A54" />
          <stop offset="100%" stopColor="#0D142B" />
        </linearGradient>
        <linearGradient id="lyraHair" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E4E0F8" />
          <stop offset="100%" stopColor="#9FA6DA" />
        </linearGradient>
      </defs>

      <circle cx="60" cy="60" r="56" fill="url(#lyraGlow)" />

      {/* Astronomer Hood */}
      <path
        d="M22 108 C22 64, 28 24, 60 14 C92 24, 98 64, 98 108 Z"
        fill="url(#lyraHood)"
        stroke="#F4D89A"
        strokeWidth="2"
      />
      <path
        d="M60 17 L62.5 23 L68.5 25.5 L62.5 28 L60 34 L57.5 28 L51.5 25.5 L57.5 23 Z"
        fill="#F4D89A"
      />

      {/* Back Hair */}
      <path
        d="M32 56 C26 78, 28 96, 36 106 L84 106 C92 96, 94 78, 88 56 Z"
        fill="#7E85B8"
      />

      {/* Neck & Collar */}
      <rect x="53" y="80" width="14" height="16" rx="4" fill="#FDE8D7" />
      <path
        d="M32 108 C38 92, 49 89, 60 93 C71 89, 82 92, 88 108 Z"
        fill="#152042"
        stroke="#F4D89A"
        strokeWidth="1.6"
      />
      <polygon
        points="60,92 65,98 60,104 55,98"
        fill="#38BDF8"
        stroke="#F4D89A"
        strokeWidth="1.4"
      />

      {/* Face */}
      <path
        d="M38 54 C38 38, 82 38, 82 54 C82 72, 71 85, 60 85 C49 85, 38 72, 38 54 Z"
        fill="#FFF0E3"
      />

      <ellipse
        cx="45"
        cy="67"
        rx="4.8"
        ry="2.5"
        fill="#F472B6"
        opacity={celebrating ? '0.45' : '0.28'}
      />
      <ellipse
        cx="75"
        cy="67"
        rx="4.8"
        ry="2.5"
        fill="#F472B6"
        opacity={celebrating ? '0.45' : '0.28'}
      />

      {celebrating ? (
        <>
          {/* Joyful Happy Eyes when Star 31 is Home */}
          <path
            d="M44 60 Q49 54 54 60"
            fill="none"
            stroke="#18224A"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M66 60 Q71 54 76 60"
            fill="none"
            stroke="#18224A"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M55 72 Q60 77.5 65 72"
            fill="none"
            stroke="#B6787E"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          {/* Extra Sparkles */}
          <path
            d="M22 36 L24 40 L28 42 L24 44 L22 48 L20 44 L16 42 L20 40 Z"
            fill="#F4D89A"
          />
          <path
            d="M98 36 L100 40 L104 42 L100 44 L98 48 L96 44 L92 42 L96 40 Z"
            fill="#38BDF8"
          />
        </>
      ) : (
        <>
          {/* Left Eye */}
          <ellipse cx="49" cy="59" rx="5.4" ry="6.2" fill="#18224A" />
          <ellipse cx="49" cy="60.5" rx="4" ry="4" fill="#38BDF8" opacity="0.7" />
          <circle cx="49" cy="59.5" r="2.2" fill="#0B1026" />
          <path
            d="M49 56.5 L49.9 58.6 L52 59.5 L49.9 60.4 L49 62.5 L48.1 60.4 L46 59.5 L48.1 58.6 Z"
            fill="#F4D89A"
          />
          <circle cx="51.2" cy="56.4" r="1.4" fill="#FFFFFF" />
          <path
            d="M43 54 Q49 50.5 55 54"
            fill="none"
            stroke="#18224A"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Right Eye */}
          <ellipse cx="71" cy="59" rx="5.4" ry="6.2" fill="#18224A" />
          <ellipse cx="71" cy="60.5" rx="4" ry="4" fill="#38BDF8" opacity="0.7" />
          <circle cx="71" cy="59.5" r="2.2" fill="#0B1026" />
          <path
            d="M71 56.5 L71.9 58.6 L74 59.5 L71.9 60.4 L71 62.5 L70.1 60.4 L68 59.5 L70.1 58.6 Z"
            fill="#F4D89A"
          />
          <circle cx="73.2" cy="56.4" r="1.4" fill="#FFFFFF" />
          <path
            d="M65 54 Q71 50.5 77 54"
            fill="none"
            stroke="#18224A"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Gentle Smile */}
          <path
            d="M56.5 73.5 Q60 76.2 63.5 73.5"
            fill="none"
            stroke="#B6787E"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}

      {/* Brows */}
      <path d="M44 49 Q49 47 54 49.5" fill="none" stroke="#6E73A8" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M66 49.5 Q71 47 76 49" fill="none" stroke="#6E73A8" strokeWidth="1.2" strokeLinecap="round" />

      {/* Hair Bangs & Locks */}
      <path
        d="M33 56 C33 34, 48 26, 60 26 C72 26, 87 34, 87 56 C84 44, 78 40, 72 48 C68 41, 63 39, 60 47 C56 39, 51 41, 47 48 C41 40, 36 44, 33 56 Z"
        fill="url(#lyraHair)"
      />
      <path d="M34 52 C30 66, 32 82, 39 92 C36 78, 37 64, 41 53 Z" fill="url(#lyraHair)" />
      <path d="M86 52 C90 66, 88 82, 81 92 C84 78, 83 64, 79 53 Z" fill="url(#lyraHair)" />

      {/* Golden Star Hairpins */}
      <path d="M39 43 L41 47 L45 49 L41 51 L39 55 L37 51 L33 49 L37 47 Z" fill="#F4D89A" />
      <path d="M81 43 L83 47 L87 49 L83 51 L81 55 L79 51 L75 49 L79 47 Z" fill="#F4D89A" />
    </svg>
  );
}
