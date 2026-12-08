import { type ReactNode, useEffect, useRef, useState } from 'react';

interface ResponsiveCardFrameProps {
  width: number;
  height: number;
  background?: string;
  children: ReactNode;
}

/**
 * Scales a fixed-pixel SVG/card stage proportionally to fit its container width
 * while keeping crisp integer-rounded outer dimensions and a 1px drafting border.
 */
export function ResponsiveCardFrame({ width, height, background, children }: ResponsiveCardFrameProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    const estWidth = Math.max(240, window.innerWidth - 48);
    return Math.min(1, estWidth / width);
  });

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const update = () => {
      const avail = Math.max(240, el.clientWidth - 2);
      setScale(Math.min(1, avail / width));
    };

    update();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [width]);

  const scaledW = Math.round(width * scale);
  const scaledH = Math.round(height * scale);

  return (
    <div ref={hostRef} style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          width: scaledW + 2,
          height: scaledH + 2,
          border: '1px solid var(--line-strong)',
          background,
          overflow: 'hidden',
          boxSizing: 'border-box',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width,
            height,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
