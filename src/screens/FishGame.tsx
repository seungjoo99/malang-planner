/** Bungeoppang baking: keep six moulds going at once. Rules live in logic/fish.ts. */
import { memo, useEffect, useRef, useState } from 'react';
import { useStore } from '../data/store';
import { bakeOf, FISH_SECONDS, newFish, tapFish, tickFish, type FishTap } from '../logic/fish';
import { PixelDessert } from '../scene/Pixel';
import { GameShell, useGameEnd } from './GameShell';

const Fish = memo(function Fish({ size }: { size: number }) { return <PixelDessert season="winter" size={size} />; });

export function FishGame({ onClose }: { onClose: () => void }) {
  const { t } = useStore();
  const game = useRef(newFish());
  const [, redraw] = useState(0);
  const [last, setLast] = useState<FishTap>('none');
  const [started, setStarted] = useState(false);
  const { result, finish, reset } = useGameEnd('fish');
  const over = !!result;

  // the clock starts with the first pour
  useEffect(() => {
    if (!started || over) return;
    let prev = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      // a long gap (app in the background) must not burn the whole batch
      game.current = tickFish(game.current, Math.min(0.25, (now - prev) / 1000));
      prev = now;
      redraw((n) => n + 1);
      if (game.current.over) { window.clearInterval(id); finish(game.current.sold); }
    }, 50);
    return () => window.clearInterval(id);
  }, [started, over, finish]);

  const tap = (i: number) => {
    const r = tapFish(game.current, i);
    if (r.did === 'none') return;
    game.current = r.game;
    if (r.did === 'sold') navigator.vibrate?.(12);
    setLast(r.did);
    setStarted(true);
    redraw((n) => n + 1);
  };
  const again = () => { game.current = newFish(); setLast('none'); setStarted(false); reset(); };

  const g = game.current;
  const line = over ? t('fishOver', { n: g.sold })
    : last === 'none' ? t('fishHow')
    : last === 'early' ? t('fishEarly')
    : last === 'clear' ? t('fishBurnt')
    : last === 'sold' ? (g.combo >= 3 ? t('fishCombo', { n: g.combo }) : t('fishSold'))
    : last === 'flip' ? t('fishFlip') : t('fishPour');

  return (
    <GameShell id="fish" line={line} mood={last === 'sold' ? 'happy' : 'normal'} score={t('fishScore', { n: g.sold })} tip={t('fishTip')} result={result} onAgain={again} onClose={onClose}>
      <div className="row" style={{ gap: 8 }}>
        <div className="bar" style={{ flex: 1, height: 12 }}><div style={{ width: `${(g.left / FISH_SECONDS) * 100}%`, background: g.left < 10 ? '#e8604c' : 'var(--gold)', transition: 'none' }} /></div>
        <span className="title" style={{ fontSize: 14, minWidth: 38, textAlign: 'right' }}>{Math.ceil(g.left)}{t('secShort')}</span>
      </div>
      <div className="griddle">
        {g.moulds.map((m, i) => {
          const bake = bakeOf(m);
          const label = bake === 'empty' ? t('mPour') : bake === 'raw' ? t('mBaking') : bake === 'burnt' ? t('mBurnt') : m.side === 1 ? t('mFlip') : t('mTake');
          return (
            <button key={i} className={`mould is-${bake}`} disabled={over} aria-label={`${i + 1}: ${label}`} onPointerDown={(e) => { if (e.button === 0) tap(i); }}
              onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tap(i); } }}>
              <span className="mould-fish" style={{ transform: m.side === 2 ? 'scaleX(-1)' : undefined }}><Fish size={64} /></span>
              <span className="mould-label">{label}</span>
            </button>
          );
        })}
      </div>
    </GameShell>
  );
}
