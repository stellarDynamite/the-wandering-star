import type { ReactNode } from 'react';

interface RpgTooltipProps {
  text: string;
  position?: 'top' | 'bottom';
  align?: 'center' | 'left' | 'right';
  children: ReactNode;
}

export function RpgTooltip({
  text,
  position = 'bottom',
  align = 'center',
  children,
}: RpgTooltipProps) {
  const posClass = position === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';
  const alignClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <div className="group relative inline-flex items-center justify-center">
      {children}
      <div
        role="tooltip"
        className={`pointer-events-none absolute z-50 hidden w-max max-w-[230px] border border-[#F4D89A]/75 bg-[#070B1A]/95 px-2.5 py-1.5 text-center text-[11px] font-medium leading-snug text-[#F5EFE0] shadow-[0_6px_20px_rgba(0,0,0,0.75)] backdrop-blur-md group-hover:block group-focus-within:block animate-tooltip-pop ${posClass} ${alignClass}`}
      >
        {text}
      </div>
    </div>
  );
}
