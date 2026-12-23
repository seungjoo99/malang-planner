/** Find the regulars: turn cards over and remember who sat where. Rules live in logic/pairs.ts. */
import { memo, useEffect, useState } from 'react';
import { SPECIES } from '../data/catalog';
import { useStore } from '../data/store';
import type { Outfit } from '../data/types';
import { flip, hide, newPairs } from '../logic/pairs';
import { PixelChar } from '../scene/Pixel';
import { GameShell, useGameEnd } from './GameShell';

/** Each customer has clothes of their own, so they differ by more than their face. */
const WEAR: Outfit[] = ['casual', 'school', 'sport', 'apron', 'pajama', 'scrubs', 'lab', 'coat'];
const Face = memo(function Face({ who }: { who: number }) { return <PixelChar species={SPECIES[who].id} outfit={WEAR[who]} mood="happy" size={42} />; });

export function PairsGame({ onClose }: { onClose: () => void }) {
  const { t } = useStore();
  const [g, setG] = useState(() => newPairs(SPECIES.length));
  const [hit, setHit] = useState<boolean | null>(null);
  const { result, finish, reset } = useGameEnd('pairs');

  useEffect(() => {
    if (g.open.length !== 2) return;
    const id = window.setTimeout(() => setG(hide), 900);
    return () => window.clearTimeout(id);
  }, [g]);

  const tap = (i: number) => {
    const r = flip(g, i);
    if (r.game === g) return;
    setG(r.game);
    setHit(r.hit);
    if (r.hit) navigator.vibrate?.(12);
    if (r.game.over) finish(r.game.tries);
  };
  const again = () => { setG(newPairs(SPECIES.length)); setHit(null); reset(); };

  const line = g.over ? t('pairsOver', { n: g.tries }) : hit ? t('pairsHit') : hit === false ? t('pairsMiss') : g.tries === 0 ? t('pairsHow') : t('pairsNext');
  return (
    <GameShell id="pairs" line={line} mood={hit ? 'happy' : 'normal'} score={t('pairsScore', { n: g.tries })} tip={t('pairsTip')} result={result} onAgain={again} onClose={onClose}>
      <div className="pairs-board">
        {g.cards.map((who, i) => {
          const found = g.found.includes(who);
          const up = found || g.open.includes(i);
          return (
            <button key={i} className={`pair-card${up ? ' up' : ''}${found ? ' found' : ''}`} disabled={found} onClick={() => tap(i)}
              aria-label={`${i + 1}: ${up ? t(`sp_${SPECIES[who].id}` as never) : t('pairsClosed')}`}>
              {up ? <Face who={who} /> : <span aria-hidden="true">?</span>}
            </button>
          );
        })}
      </div>
    </GameShell>
  );
}
