/** Macaron pop: box touching macarons of one flavour. Rules live in logic/pop.ts. */
import { memo, useState } from 'react';
import { useStore } from '../data/store';
import { BOXES, COLS, groupAt, newPop, pointsFor, pop, ROWS } from '../logic/pop';
import { GameShell, useGameEnd } from './GameShell';

const INK = '#4a2f2a';
/** [shell, shade, cream]; each flavour also has its own mark, so colour is never the only difference. */
const LOOK: [string, string, string][] = [['#f59ca6', '#dd7585', '#fff7ee'], ['#8fd0a8', '#63ad80', '#fff7ee'], ['#ffd977', '#e3b244', '#fff7ee'], ['#a994e6', '#8069c4', '#fff7ee']];
const MARK = [
  // heart, leaf, sun dot, star
  [[4, 2], [7, 2], [4, 3], [5, 3], [6, 3], [7, 3], [5, 4], [6, 4]],
  [[7, 2], [5, 3], [6, 3], [4, 4], [5, 4]],
  [[5, 2], [6, 2], [5, 3], [6, 3]],
  [[4, 2], [6, 2], [5, 3], [7, 3], [4, 4], [6, 4]],
];

export const MacaronArt = memo(function MacaronArt({ f }: { f: number }) {
  const [c, shade, cream] = LOOK[f];
  return (
    <svg viewBox="0 0 12 12" width="100%" height="100%" shapeRendering="crispEdges" aria-hidden="true" style={{ display: 'block' }}>
      <path d="M3 0h6v1h2v1h1v8h-1v1h-2v1h-6v-1h-2v-1h-1v-8h1v-1h2z" fill={INK} />
      <path d="M3 1h6v1h2v3h-10v-3h2z" fill={c} /><rect x="1" y="5" width="10" height="1" fill={shade} />
      <rect x="1" y="6" width="10" height="1" fill={cream} />
      <path d="M1 7h10v3h-2v1h-6v-1h-2z" fill={c} /><path d="M1 9h10v1h-2v1h-6v-1h-2z" fill={shade} />
      {MARK[f].map(([x, y]) => <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill="#fffdf8" />)}
    </svg>
  );
});

export function PopGame({ onClose }: { onClose: () => void }) {
  const { t } = useStore();
  const [g, setG] = useState(() => newPop());
  const [last, setLast] = useState<{ n: number; i: number; key: number } | null>(null);
  const { result, finish, reset } = useGameEnd('pop');
  const tap = (i: number) => {
    const r = pop(g, i);
    setLast({ n: r.n, i, key: Date.now() });
    if (!r.n) return;
    if (r.n >= 5) navigator.vibrate?.(15);
    setG(r.game);
    if (r.game.over) finish(r.game.score);
  };
  const again = () => { setG(newPop()); setLast(null); reset(); };
  const line = g.over ? t('popOver', { n: g.score }) : !last ? t('popHow') : !last.n ? t('popAlone') : last.n >= 6 ? t('popBig', { n: last.n }) : t('popGot', { n: last.n, p: pointsFor(last.n) });
  // drawn in id order, so a macaron keeps its element while it falls and the browser can animate the move
  const order = g.cells.map((m, i) => ({ ...m, i })).sort((a, b) => a.id - b.id);
  return (
    <GameShell id="pop" line={line} mood={(last?.n ?? 0) >= 4 ? 'happy' : 'normal'} score={t('popScore', { n: g.score })} tip={t('popTip')} result={result} onAgain={again} onClose={onClose}>
      <div className="between" style={{ fontSize: 14 }}>
        <b>{t('popBoxes', { n: g.boxes })}</b>
        <div className="row" style={{ gap: 3, flex: 1, maxWidth: 210 }} aria-hidden="true">{Array.from({ length: BOXES }, (_, i) => <span key={i} style={{ flex: 1, height: 10, background: i < g.boxes ? '#e8604c' : 'var(--line2)' }} />)}</div>
      </div>
      <div className="pop-board" style={{ aspectRatio: `${COLS} / ${ROWS}` }}>
        {order.map((m) => {
          const x = m.i % COLS, y = Math.floor(m.i / COLS);
          return (
            <button key={m.id} className="macaron" disabled={g.over} onClick={() => tap(m.i)} aria-label={t('popCell', { f: t(`mac${m.f}` as never), n: groupAt(g.cells, m.i).length })}
              style={{ left: `${(x / COLS) * 100}%`, top: `${(y / ROWS) * 100}%`, width: `${100 / COLS}%`, height: `${100 / ROWS}%` }}>
              <MacaronArt f={m.f} />
            </button>
          );
        })}
        {!!last?.n && <span key={last.key} className="pop-points num" style={{ left: `${((last.i % COLS + 0.5) / COLS) * 100}%`, top: `${((Math.floor(last.i / COLS) + 0.5) / ROWS) * 100}%` }}>+{pointsFor(last.n)}</span>}
      </div>
    </GameShell>
  );
}
