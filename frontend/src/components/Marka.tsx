/** Marka: vurgu renginde yuvarlak kare içinde F. 16 pikselde de okunur. */

export function LogoIsareti({ boyut = 28 }: { boyut?: number }) {
  return (
    <svg width={boyut} height={boyut} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--vurgu)" />
      <path d="M9 8h14v4H13v3h9v4h-9v5H9z" fill="var(--vurgu-ustu)" />
    </svg>
  );
}

export function Marka({ boyut = 30 }: { boyut?: number }) {
  return (
    <span className="marka" style={{ fontSize: Math.round(boyut * 0.6) }}>
      <LogoIsareti boyut={boyut} />
      <span>FabrikaOS</span>
    </span>
  );
}
