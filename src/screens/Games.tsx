/** Game tab: pick a break-time mini-game. */
import { useCallback, useState } from 'react';
import { REWARD } from '../data/catalog';
import { useStore } from '../data/store';
import type { GameId, Season } from '../data/types';
import { gameCoinsLeft, GAMES } from '../logic/games';
import { PixelChar, PixelDessert } from '../scene/Pixel';
import { CoinIcon } from '../components/ui';
import { CakeGame, CakeIcon } from './CakeGame';
import { FishGame } from './FishGame';
import { PairsGame } from './PairsGame';
import { MacaronArt, PopGame } from './PopGame';

const PLAY = { fish: FishGame, cake: CakeGame, pairs: PairsGame, pop: PopGame };

function GameIcon({ id, season }: { id: GameId; season: Season }) {
  if (id === 'fish') return <PixelDessert season="winter" size={56} />;
  if (id === 'cake') return <CakeIcon season={season} />;
  if (id === 'pairs') return <div className="row" style={{ gap: 2 }}><PixelChar species="rabbit" outfit="casual" mood="happy" size={28} /><PixelChar species="rabbit" outfit="casual" mood="happy" size={28} /></div>;
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, width: 54 }}>{[0, 1, 2, 3].map((f) => <MacaronArt key={f} f={f} />)}</div>;
}

export function GameScreen() {
  const { state, t, today, season } = useStore();
  const [open, setOpen] = useState<GameId | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const Game = open && PLAY[open];
  const max = REWARD.gameCoinsPerDay;
  return (
    <div className="page-inner">
      <div className="between" style={{ minHeight: 52 }}>
        <div className="col" style={{ gap: 2 }}>
          <h1 className="title" style={{ margin: 0, fontSize: 26 }}>{t('tabGame')}</h1>
          <span className="muted" style={{ fontSize: 14 }}>{t('gameSub')}</span>
        </div>
        <span className="pill" style={{ whiteSpace: 'nowrap' }} aria-label={t('gameCoinsToday', { n: max - gameCoinsLeft(state, today), max })}><CoinIcon size={18} /> {t('gameCoinsShort', { n: max - gameCoinsLeft(state, today), max })}</span>
      </div>
      <div className="game-list">
        {GAMES.map((id) => {
          const best = state.gameBest?.[id];
          return (
            <button key={id} className="card row pressable game-card" onClick={() => setOpen(id)}>
              <span className="game-icon"><GameIcon id={id} season={season} /></span>
              <span className="col" style={{ gap: 3, flex: 1, minWidth: 0 }}>
                <span className="title" style={{ fontSize: 18 }}>{t(`g_${id}` as never)}</span>
                <span className="muted" style={{ fontSize: 14 }}>{t(`gh_${id}` as never)}</span>
                <b style={{ fontSize: 13, color: '#8A5310' }}>{best === undefined ? t('gameNoBest') : t('gameBest', { n: t(`${id}Score` as never, { n: best }) })}</b>
              </span>
            </button>
          );
        })}
      </div>
      {Game && <Game onClose={close} />}
    </div>
  );
}
