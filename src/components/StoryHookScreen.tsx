import { LyraPortrait } from './LyraPortrait';

interface StoryHookScreenProps {
  onEnterConsole: () => void;
}

const INTRO_STARS = [
  { x: '8%', y: '14%', size: 3, delay: '0s' },
  { x: '18%', y: '28%', size: 2, delay: '0.8s' },
  { x: '27%', y: '11%', size: 3, delay: '1.5s' },
  { x: '39%', y: '24%', size: 2, delay: '0.4s' },
  { x: '52%', y: '16%', size: 3, delay: '2.1s' },
  { x: '65%', y: '10%', size: 2, delay: '1.2s' },
  { x: '76%', y: '22%', size: 3, delay: '0.6s' },
  { x: '88%', y: '14%', size: 2, delay: '1.9s' },
  { x: '93%', y: '34%', size: 3, delay: '0.9s' },
  { x: '13%', y: '48%', size: 2, delay: '1.7s' },
  { x: '83%', y: '46%', size: 2, delay: '2.4s' },
];

export function StoryHookScreen({ onEnterConsole }: StoryHookScreenProps) {
  return (
    <div className="relative flex min-h-dvh w-full flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#090D1F] px-4 py-6 text-[#F5EFE0] sm:px-6 sm:py-8">
      {/* Swirling Nebula Clouds */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.16) 0%, rgba(9,13,31,0) 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[-80px] top-16 h-[500px] w-[500px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(244,114,182,0.13) 0%, rgba(88,28,135,0.08) 45%, rgba(9,13,31,0) 75%)',
        }}
      />

      {/* Twinkling Pixel Stars */}
      {INTRO_STARS.map((s, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          style={{
            left: s.x,
            top: s.y,
            width: `${s.size}px`,
            height: `${s.size}px`,
            animationDelay: s.delay,
          }}
          className="animate-twinkle pointer-events-none absolute bg-[#F4D89A]"
        />
      ))}

      {/* Top Sky: Crescent Moon + Title Crest */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center pt-6 text-center">
        <div className="animate-float-slow mb-5 flex items-center justify-center">
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="h-16 w-16 drop-shadow-[0_0_22px_rgba(244,216,154,0.5)]"
          >
            <path
              d="M38 10a22 22 0 1 0 18 34.8A18 18 0 0 1 38 10Z"
              fill="#F4D89A"
            />
            <path
              d="M48 16 L49.6 20.4 L54 22 L49.6 23.6 L48 28 L46.4 23.6 L42 22 L46.4 20.4 Z"
              fill="#F5EFE0"
            />
          </svg>
        </div>

        <span className="border border-[#F4D89A]/45 bg-[#121A3A]/85 px-3 py-1 font-pixel text-[10px] tracking-widest text-[#F4D89A]">
          NOCTURNAL OBSERVATORY · BINARY SEARCH RPG
        </span>
        <h1 className="mt-4 font-cinzel text-3xl font-extrabold tracking-widest text-[#F4D89A] drop-shadow-[0_0_18px_rgba(244,216,154,0.35)] sm:text-5xl">
          SIGNAL 31
        </h1>
        <p className="mt-1 font-cinzel text-sm font-bold tracking-[0.25em] text-[#A9A3D8] sm:text-base">
          THE WANDERING STAR
        </p>
      </div>

      {/* Observatory Silhouette Horizon */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 160"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 h-44 w-full opacity-90"
      >
        <path
          d="M0 120 L180 86 L360 112 L560 72 L760 105 L960 66 L1160 98 L1320 74 L1440 94 L1440 160 L0 160 Z"
          fill="#050814"
        />
      </svg>

      {/* Bottom Classic RPG Dialogue Frame */}
      <div className="relative z-10 mx-auto w-full max-w-4xl border-2 border-[#F4D89A]/60 bg-[#10172E]/95 p-5 shadow-[0_0_40px_rgba(0,0,0,0.75)] backdrop-blur-md sm:p-6">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <div className="shrink-0">
            <LyraPortrait className="h-24 w-24 sm:h-28 sm:w-28" />
          </div>

          <div className="flex-1 text-center sm:text-left">
            <span className="inline-block border border-[#F4D89A]/60 bg-[#1D2850] px-3 py-0.5 font-cinzel text-xs font-bold tracking-wider text-[#F4D89A]">
              Lyra • Apprentice Stargazer
            </span>

            <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#F5EFE0] sm:text-base">
              <p>
                &ldquo;Seven years ago, a wandering star vanished from every
                telescope&apos;s view. Tonight, our observatory console caught a
                faint whisper calling on Frequency{' '}
                <span className="font-mono font-bold text-[#F4D89A]">31</span>:
                &lsquo;Psst... can you find me?&rsquo;&rdquo;
              </p>
              <p className="text-[#D2D6EE]">
                &ldquo;Nine star-signals are flickering in the sky. Step up to
                the console and help me isolate Star{' '}
                <span className="font-mono font-bold text-[#F4D89A]">31</span>{' '}
                before it fades!&rdquo;
              </p>
            </div>

            <div className="mt-5 flex justify-center sm:justify-end">
              <button
                type="button"
                onClick={onEnterConsole}
                className="border-2 border-[#F4D89A] bg-gradient-to-r from-[#2D2412] via-[#4A3B1B] to-[#2D2412] px-6 py-2.5 font-cinzel text-sm font-extrabold tracking-wider text-[#F4D89A] shadow-[0_0_24px_rgba(244,216,154,0.35)] transition hover:brightness-110 active:translate-y-px"
              >
                ✦ Enter the Star Console →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
