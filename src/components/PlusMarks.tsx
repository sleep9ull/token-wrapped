import { useState } from 'react';
import { FONT_MONO } from '../theme/design';

export function PlusCorner({
  pos,
  color,
}: {
  pos: 'tl' | 'tr' | 'bl' | 'br';
  color?: string;
}) {
  return (
    <span
      className={`plus ${pos}`}
      aria-hidden="true"
      style={color ? { color } : undefined}
    />
  );
}

export function FrameCrosshairs({ color }: { color?: string }) {
  return (
    <>
      <PlusCorner pos="tl" color={color} />
      <PlusCorner pos="tr" color={color} />
      <PlusCorner pos="bl" color={color} />
      <PlusCorner pos="br" color={color} />
    </>
  );
}

export function ArchitecturalAvatar({
  src,
  initials,
  size,
  bg,
  fg,
  borderColor,
}: {
  src: string | null;
  initials: string;
  size: number;
  bg: string;
  fg: string;
  borderColor: string;
}) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        onError={() => setFailed(true)}
        style={{
          width: size,
          height: size,
          objectFit: 'cover',
          display: 'block',
          flexShrink: 0,
          border: `1px solid ${borderColor}`,
          background: bg,
        }}
      />
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        background: bg,
        color: fg,
        border: `1px solid ${borderColor}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        fontFamily: FONT_MONO,
        fontWeight: 600,
        fontSize: Math.round(size * 0.34),
      }}
    >
      {initials}
    </div>
  );
}
