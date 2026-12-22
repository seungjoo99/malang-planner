/** Game tab: cake tower, the break-time mini-game. Rules live in logic/stack.ts. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { REWARD } from '../data/catalog';
import { useStore } from '../data/store';
import type { Season } from '../data/types';
import { BOARD_W, drop, finishGame, gameCoinsLeft, newGame, tick, type Layer, type StackGame } from '../logic/stack';
import { PixelChar } from '../scene/Pixel';
import { CoinIcon, Icon } from '../components/ui';

const H = 116;
const LH = 8;
const FLOOR = H - 14;
const INK = '#4a2f2a';
/** Cake colours per season: [sponge, sponge shade, cream] for each flavour in turn. */
const FLAVOURS: Record<Season, [string, string, string][]> = {
  spring: [['#f59ca6', '#e07f8d', '#fff7ee'], ['#fff1dc', '#ecd3b0', '#f59ca6'], ['#cdebb0', '#a9d088', '#fff7ee']],
  summer: [['#8cc8f0', '#69aad8', '#fff7ee'], ['#fff1dc', '#ecd3b0', '#5dbb9b'], ['#ffe08a', '#e8c054', '#fff7ee']],
  fall: [['#b07a4a', '#93612f', '#fff1dc'], ['#f7c590', '#dfa566', '#7a4a2c'], ['#e58b3a', '#c46f22', '#fff1dc']],
  winter: [['#7a4a35', '#603726', '#fff7ee'], ['#fff1dc', '#ecd3b0', '#e8604c'], ['#f2b45a', '#d6923a', '#fff7ee']],
};
const SKY = ['#ffe9d6', '#ffd9d0', '#f3c6da', '#cfc0ee', '#9fa8e6', '#6470bf', '#39437f', '#232a58'];

function drawCake(c: CanvasRenderingContext2D, l: Layer, y: number, flavour: [string, string, string]) {
  const x = Math.round(l.x), w = Math.round(l.w);
  const [main, shade, cream] = flavour;
  c.fillStyle = INK;
  c.fillRect(x, y, w, LH);
  if (w < 3) return;
  c.fillStyle = main;
  c.fillRect(x + 1, y + 1, w - 2, LH - 1);
  c.fillStyle = shade;
  c.fillRect(x + 1, y + LH - 2, w - 2, 1);
  c.fillStyle = cream;
  c.fillRect(x + 1, y + 1, w - 2, 2);
  for (let i = 2; i < w - 3; i += 5) c.fillRect(x + i, y + 3, 2, (i / 5) % 2 < 1 ? 2 : 1);
}

interface Fx { debris: { l: Layer; y: number; vy: number; f: number }[]; cam: number; flash: number }

function draw(c: CanvasRenderingContext2D, g: StackGame, fx: Fx, season: Season) {
  const flavours = FLAVOURS[season];
  const cam = Math.round(fx.cam);
  // the sky gets darker as the tower climbs
  for (let y = 0; y < H; y += 4) {
    const up = (FLOOR - y + cam) / 62;
    const i = Math.max(0, Math.min(SKY.length - 1, Math.floor(up)));
    const j = Math.min(SKY.length - 1, i + 1);
    c.fillStyle = SKY[i];
    c.fillRect(0, y, BOARD_W, 4);
    // dither the band into the next colour
    if (up - i > 0.7) { c.fillStyle = SKY[j]; for (let x = (y / 4) % 2 ? 0 : 4; x < BOARD_W; x += 8) c.fillRect(x, y, 4, 4); }
  }
  c.fillStyle = '#fff7ee';
  for (let i = 0; i < 40; i++) {
    const wy = 260 + i * 23, sy = FLOOR - wy + cam;
    if (sy > 0 && sy < H) c.fillRect((i * 37) % BOARD_W, sy, 1, 1);
  }
  const yOf = (i: number) => FLOOR - (i + 1) * LH + cam;
  // table and plate
  c.fillStyle = INK; c.fillRect(0, FLOOR + 3 + cam, BOARD_W, 40);
  c.fillStyle = '#d99a5b'; c.fillRect(0, FLOOR + 4 + cam, BOARD_W, 40);
  c.fillStyle = '#c07f42'; for (let x = 6; x < BOARD_W; x += 24) c.fillRect(x, FLOOR + 7 + cam, 12, 1);
  c.fillStyle = INK; c.fillRect(18, FLOOR + cam, 60, 3);
  c.fillStyle = '#ffffff'; c.fillRect(19, FLOOR + cam, 58, 2);
  g.layers.forEach((l, i) => { const y = yOf(i); if (y < H && y > -LH) drawCake(c, l, y, flavours[i % flavours.length]); });
  if (fx.flash > 0) {
    const l = g.layers[g.layers.length - 1];
    c.fillStyle = `rgba(255,255,255,${Math.min(0.8, fx.flash * 3)})`;
    c.fillRect(l.x, yOf(g.layers.length - 1), l.w, LH);
  }
  for (const d of fx.debris) drawCake(c, d.l, Math.round(d.y + cam), flavours[d.f % flavours.length]);
  if (!g.over) drawCake(c, g.cur, yOf(g.layers.length) - 6, flavours[g.layers.length % flavours.length]);
}

export function GameScreen() {
  const { t } = useStore();
  return (
    <div className="page-inner">
      <div className="col" style={{ gap: 2, minHeight: 52 }}>
        <h1 className="title" style={{ margin: 0, fontSize: 26 }}>{t('tabGame')}</h1>
        <span className="muted" style={{ fontSize: 14 }}>{t('gameSub')}</span>
      </div>
      <CakeGameCard />
    </div>
  );
}

function CakeGameCard() {
  const { state, t, today, season } = useStore();
  const [open, setOpen] = useState(false);
  const f = FLAVOURS[season];
  return (
    <div className="card col" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 14 }}>
        <svg width="64" height="64" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" style={{ flex: 'none' }}>
          {[0, 1, 2].map((i) => {
            const x = 1 + i * 2, y = 11 - i * 4, w = 14 - i * 4;
            return <g key={i}><rect x={x} y={y} width={w} height="5" fill={INK} /><rect x={x + 1} y={y + 1} width={w - 2} height="3" fill={f[i][0]} /><rect x={x + 1} y={y + 1} width={w - 2} height="1" fill={f[i][2]} /></g>;
          })}
          <rect x="7" y="1" width="2" height="2" fill="#e8485f" />
        </svg>
        <div className="col" style={{ gap: 2, flex: 1 }}>
          <h3>{t('gameTitle')}</h3>
          <span className="muted" style={{ fontSize: 14 }}>{t('gameHint')}</span>
        </div>
      </div>
      <div className="between" style={{ fontSize: 13 }}>
        <span className="muted">{t('gameBest', { n: state.game?.best ?? 0 })}</span>
        <span className="muted">{t('gameCoinsToday', { n: REWARD.gameCoinsPerDay - gameCoinsLeft(state, today), max: REWARD.gameCoinsPerDay })}</span>
      </div>
      <button className="btn btn-gold" onClick={() => setOpen(true)}>{t('gamePlay')}</button>
      {open && <CakeGame onClose={() => setOpen(false)} />}
    </div>
  );
}

function CakeGame({ onClose }: { onClose: () => void }) {
  const { state, update, t, today, season } = useStore();
  const p = state.profile!;
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const board = useRef<HTMLButtonElement | null>(null);
  const game = useRef<StackGame>(newGame());
  const fx = useRef<Fx>({ debris: [], cam: 0, flash: 0 });
  const [hud, setHud] = useState({ score: 0, combo: 0, perfect: false });
  const [result, setResult] = useState<{ coins: number; best: boolean } | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    board.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      // a long gap (app in the background) must not jump the cake across the board
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      game.current = tick(game.current, dt);
      const f = fx.current;
      const target = Math.max(0, (game.current.layers.length - 5) * LH);
      f.cam += (target - f.cam) * Math.min(1, dt * 9);
      f.flash = Math.max(0, f.flash - dt);
      f.debris = f.debris.map((d) => ({ ...d, vy: d.vy + 260 * dt, y: d.y + d.vy * dt })).filter((d) => d.y + f.cam < H + 20);
      draw(c, game.current, f, season);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [season]);

  const tap = useCallback(() => {
    const g = game.current;
    if (g.over) return;
    const r = drop(g);
    game.current = r.game;
    if (r.cut) fx.current.debris.push({ l: r.cut, y: FLOOR - (g.layers.length + 1) * LH, vy: 0, f: g.layers.length });
    if (r.perfect) { fx.current.flash = 0.25; navigator.vibrate?.(12); }
    setHud({ score: r.game.score, combo: r.game.combo, perfect: r.perfect });
    if (r.game.over) {
      navigator.vibrate?.([40, 40, 40]);
      const done = finishGame(stateRef.current, today, r.game.score);
      update((s) => finishGame(s, today, r.game.score).state);
      setResult({ coins: done.coins, best: done.best });
    }
  }, [today, update]);

  const again = () => {
    game.current = newGame();
    fx.current = { debris: [], cam: 0, flash: 0 };
    setHud({ score: 0, combo: 0, perfect: false });
    setResult(null);
    board.current?.focus({ preventScroll: true });
  };

  const line = result ? t(result.best ? 'gameNewBest' : 'gameOver') : hud.combo >= 2 ? t('gameCombo', { n: hud.combo }) : hud.perfect ? t('gamePerfect') : hud.score === 0 ? t('gameHow') : t('gameGo');

  // no tap-outside-to-close here: a quick tap that lands off the board must not end the game
  return createPortal(
    <div className="overlay game-overlay">
      <div className="sheet game-sheet" role="dialog" aria-modal="true" aria-label={t('gameTitle')}>
        <div className="between">
          <h2 style={{ fontSize: 20 }}>{t('gameTitle')}</h2>
          <button className="btn btn-white btn-icon" aria-label={t('close')} onClick={onClose}><Icon name="close" size={18} stroke={2.6} /></button>
        </div>
        <div className="row" style={{ gap: 12 }}>
          <PixelChar species={p.species} outfit={p.outfit} mood={result ? (result.best ? 'happy' : 'sleepy') : hud.perfect ? 'happy' : 'normal'} size={40} />
          <span style={{ flex: 1, fontSize: 15, fontWeight: 700 }} aria-live="polite">{line}</span>
          <span className="num" style={{ fontSize: 28, whiteSpace: 'nowrap' }}>{t('gameLayers', { n: hud.score })}</span>
        </div>
        <button ref={board} className="game-board" aria-label={t('gameDrop')} disabled={!!result}
          onPointerDown={(e) => { if (e.button === 0) tap(); }}
          onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tap(); } }}>
          <canvas ref={canvas} width={BOARD_W} height={H} />
        </button>
        {result ? (
          <div className="col" style={{ gap: 10 }}>
            <span className="row" style={{ justifyContent: 'center', gap: 6, fontSize: 15 }}>
              {result.coins > 0 ? <><CoinIcon size={18} /> <b>{t('coinsPlus', { n: result.coins })}</b></> : gameCoinsLeft(state, today) === 0 ? t('gameCapped') : t('gameNoCoins', { n: REWARD.gameLayersPerCoin })}
            </span>
            <div className="row">
              <button className="btn btn-white" onClick={onClose}>{t('gameStop')}</button>
              <button className="btn btn-gold" style={{ flex: 1 }} onClick={again}>{t('gameAgain')}</button>
            </div>
          </div>
        ) : <span className="muted" style={{ fontSize: 13, textAlign: 'center' }}>{t('gameTip')}</span>}
      </div>
    </div>,
    document.body,
  );
}
