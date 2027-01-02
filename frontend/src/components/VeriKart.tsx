/**
 * Board/grid varlık kartı — üst satır (kod + durum/öncelik pimi) + başlık + meta çipleri + alt
 * (footer: durum geçiş butonları / yaş). Kanban kartları ve belge grid'i bu kartı kullanır.
 * ``onClick`` verilirse başlık düğme olur ve tıklama alanı bütün kartı kaplar; alttaki eylem
 * düğmeleri kartın üstünde, ayrı ayrı odaklanır.
 */

import type { ReactNode } from 'react';

export function VeriKart({
  ustSol,
  ustSag,
  baslik,
  meta,
  alt,
  onClick,
}: {
  /** Üst satır sol (ör. kod — mono). */
  ustSol?: ReactNode;
  /** Üst satır sağ (ör. öncelik/durum pimi). */
  ustSag?: ReactNode;
  baslik: ReactNode;
  /** Meta çipleri satırı (ör. makine, atanan, yaş). */
  meta?: ReactNode;
  /** Alt/footer (ör. durum geçiş butonları). */
  alt?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <div className={onClick ? 'kanban-kart acilir' : 'kanban-kart'}>
      {(ustSol || ustSag) && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span className="sayisal" style={{ fontSize: 13.5, color: 'var(--metin-soluk)' }}>
            {ustSol}
          </span>
          {ustSag}
        </div>
      )}
      {onClick ? (
        <button type="button" className="kanban-baslik" onClick={onClick}>
          {baslik}
        </button>
      ) : (
        <div className="kanban-baslik">{baslik}</div>
      )}
      {meta && (
        <div
          style={{
            display: 'flex',
            gap: 14,
            color: 'var(--metin-soluk)',
            fontSize: 13.5,
            flexWrap: 'wrap',
          }}
        >
          {meta}
        </div>
      )}
      {alt && <div className="kanban-alt">{alt}</div>}
    </div>
  );
}
