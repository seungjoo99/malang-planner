import type { Season } from '../data/types';

/** Small dessert icon for the season (placeholder art; the design thread may replace it). */
export function Dessert({ season, size = 40 }: { season: Season; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 72 68" aria-hidden="true">
      {season === 'spring' && <g><rect x="12" y="30" width="48" height="28" rx="6" fill="#FFF3E0" stroke="#EAD2BA" strokeWidth="2" /><rect x="12" y="42" width="48" height="5" fill="#F28DA6" /><path d="M12 32 Q18 26 24 32 Q30 26 36 32 Q42 26 48 32 Q54 26 60 32 L60 30 Q36 20 12 30 Z" fill="#FFFFFF" /><path d="M28 24 Q36 4 44 24 Q36 30 28 24 Z" fill="#E8485F" /></g>}
      {season === 'summer' && <g><path d="M22 32 L36 66 L50 32 Z" fill="#E9B26A" stroke="#C9822A" strokeWidth="2" /><circle cx="36" cy="22" r="14" fill="#F7B6C6" /><circle cx="27" cy="30" r="9" fill="#F7B6C6" /><circle cx="45" cy="30" r="9" fill="#F7B6C6" /><circle cx="36" cy="10" r="4" fill="#E8485F" /></g>}
      {season === 'fall' && <g><path d="M14 48 H58 L54 60 H18 Z" fill="#E9C98E" /><path d="M16 48 Q16 22 36 18 Q56 22 56 48 Z" fill="#B98352" /><path d="M30 14 Q36 2 42 14 Q42 20 36 20 Q30 20 30 14 Z" fill="#7A4A28" /></g>}
      {season === 'winter' && <g><path d="M50 38 L66 26 L64 50 Z" fill="#E9A94B" stroke="#B9772C" strokeWidth="2" /><ellipse cx="32" cy="38" rx="24" ry="17" fill="#E9A94B" stroke="#B9772C" strokeWidth="2" /><circle cx="18" cy="34" r="3" fill="#4B3426" /><path d="M30 30 Q34 34 30 38 M38 30 Q42 34 38 38 M34 40 Q38 44 34 48 M42 40 Q46 44 42 48" stroke="#B9772C" strokeWidth="1.8" fill="none" strokeLinecap="round" /></g>}
    </svg>
  );
}
