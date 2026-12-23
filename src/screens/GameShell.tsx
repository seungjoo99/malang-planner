/** The frame every mini-game plays in: title, the person's character with one line, the score, the board, then the result. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { REWARD } from '../data/catalog';
import { useStore } from '../data/store';
import type { GameId, Mood } from '../data/types';
import { finishGame, gameCoinsLeft } from '../logic/games';
import { PixelChar } from '../scene/Pixel';
import { CoinIcon, Icon } from '../components/ui';

export interface GameResult { coins: number; best: boolean }

/** Pays once when a game ends. `reset` clears the result for another round. */
export function useGameEnd(id: GameId) {
  const { state, update, today } = useStore();
  const latest = useRef(state);
  latest.current = state;
  const [result, setResult] = useState<GameResult | null>(null);
  const finish = useCallback((score: number) => {
    const { coins, best } = finishGame(latest.current, today, id, score);
    update((s) => finishGame(s, today, id, score).state);
    setResult({ coins, best });
  }, [id, today, update]);
  return { result, finish, reset: useCallback(() => setResult(null), []) };
}

export function GameShell(p: {
  id: GameId; line: string; mood: Mood; score: string; tip: string;
  result: GameResult | null; onAgain: () => void; onClose: () => void; children: ReactNode;
}) {
  const { state, t, today } = useStore();
  const me = state.profile!;
  const { onClose, result } = p;
  const title = t(`g_${p.id}` as never);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const capped = gameCoinsLeft(state, today) === 0;
  // no tap-outside-to-close here: a quick tap that lands off the board must not end the game
  return createPortal(
    <div className="overlay game-overlay">
      <div className="sheet game-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="between">
          <h2 style={{ fontSize: 20 }}>{title}</h2>
          <button className="btn btn-white btn-icon" aria-label={t('close')} onClick={onClose}><Icon name="close" size={18} stroke={2.6} /></button>
        </div>
        <div className="row" style={{ gap: 12 }}>
          <PixelChar species={me.species} outfit={me.outfit} mood={result ? 'happy' : p.mood} size={40} />
          <span style={{ flex: 1, fontSize: 15, fontWeight: 700, minHeight: 42, display: 'flex', alignItems: 'center' }} aria-live="polite">{result?.best ? t('gameNewBest') : p.line}</span>
          <span className="num" style={{ fontSize: 26, whiteSpace: 'nowrap' }}>{p.score}</span>
        </div>
        {p.children}
        {result ? (
          <div className="col" style={{ gap: 10 }}>
            <span className="row" style={{ justifyContent: 'center', gap: 6, fontSize: 15, textAlign: 'center' }}>
              {result.coins > 0 ? <><CoinIcon size={18} /> <b>{t('coinsPlus', { n: result.coins })}</b></> : capped ? t('gameCapped', { max: REWARD.gameCoinsPerDay }) : t('gameNoCoins')}
            </span>
            {/* takes no taps for a moment, so the last quick tap of the game doesn't land on a button */}
            <div className="row game-end">
              <button className="btn btn-white" onClick={onClose}>{t('gameStop')}</button>
              <button className="btn btn-gold" style={{ flex: 1 }} onClick={p.onAgain}>{t('gameAgain')}</button>
            </div>
          </div>
        ) : <span className="muted" style={{ fontSize: 13, textAlign: 'center' }}>{p.tip}</span>}
      </div>
    </div>,
    document.body,
  );
}
