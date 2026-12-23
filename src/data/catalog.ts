import type { Category, Outfit, Season, Species } from './types';

export const SPECIES: { id: Species; rec?: boolean }[] = [
  { id: 'female' }, { id: 'male' }, { id: 'dog' }, { id: 'cat' },
  { id: 'rabbit', rec: true }, { id: 'bear', rec: true }, { id: 'hamster', rec: true }, { id: 'penguin', rec: true },
];

export const OUTFITS: { id: Outfit; rec?: boolean }[] = [
  { id: 'apron' }, { id: 'coat' }, { id: 'casual' }, { id: 'school' },
  { id: 'scrubs', rec: true }, { id: 'lab', rec: true }, { id: 'pajama', rec: true }, { id: 'sport', rec: true },
];

export const SEASONS: Season[] = ['spring', 'summer', 'fall', 'winter'];

export const SEASON_COLOR: Record<Season, { awning: string; soft: string; deep: string }> = {
  spring: { awning: '#F28DA6', soft: '#FDE4EA', deep: '#B5475F' },
  summer: { awning: '#5FB2E6', soft: '#DDF0FB', deep: '#2F6F98' },
  fall: { awning: '#E58B3A', soft: '#FBE6D0', deep: '#9A5314' },
  winter: { awning: '#E8604C', soft: '#FFE3DD', deep: '#B23A26' },
};

export const CATEGORIES: Category[] = ['study', 'research', 'clinic', 'health', 'life'];

export const CATEGORY_COLOR: Record<Category, { bg: string; fg: string; dot: string }> = {
  study: { bg: '#E1F3EC', fg: '#2E7D62', dot: '#5DBB9B' },
  research: { bg: '#E3E7F6', fg: '#3E4C7A', dot: '#6F7FC0' },
  clinic: { bg: '#FDEFD0', fg: '#8A5310', dot: '#F2A93B' },
  health: { bg: '#FFE3DD', fg: '#B23A26', dot: '#E8604C' },
  life: { bg: '#F1E6FA', fg: '#6B4A93', dot: '#A98BD3' },
};

/** Cumulative stars needed for each level (index = level). Level 1 starts at 0. */
/** Stars needed for each level. Lv.2 5, Lv.3 15, Lv.5 50, Lv.10 200, Lv.15 500, Lv.20 1000 (plan v1, rebalanced). */
export const LEVEL_STARS = [0, 0, 5, 15, 30, 50, 75, 100, 130, 165, 200, 250, 310, 370, 430, 500, 590, 690, 790, 890, 1000];
export const MAX_LEVEL = LEVEL_STARS.length - 1;

/** Dex cards open at these star totals. */
export const DEX_STARS = [5, 10, 15, 30, 60, 100, 200, 365, 500, 700, 1000, 1500];

export const REWARD = {
  taskCoins: 10,
  stepCoins: 3,
  maxPaidTasksPerDay: 20,
  habitCoins: 5,
  /** One star per finished to-do, up to this many a day. */
  taskStars: 1,
  maxTaskStarsPerDay: 10,
  /** Focus baking: coins per 5 minutes; a burnt batch pays half. */
  focusCoinsPer5: 2,
  /** Mini-games: points for one coin (pairs pays by tries, see logic/games.ts). The daily cap is shared, so to-dos stay the main income. */
  gamePointsPerCoin: { cake: 2, fish: 4, pop: 60 },
  gameCoinsPerDay: 10,
  chests: [
    { at: 50, coins: 20, stars: 0 },
    { at: 80, coins: 40, stars: 1 },
    { at: 100, coins: 30, stars: 2 },
  ],
  /** Hour of day when a new planner day starts (late-night study counts for the day before). */
  dayStartHour: 4,
};

/**
 * Coin shop. Pictures are emoji placeholders until the new art lands; swap `icon` for art ids then.
 * Side menus belong to a season: they can be bought in that season only and then show on the shelf
 * and in the baking show.
 */
export type ShopKind = 'deco' | 'menu';
export interface ShopItem {
  id: string;
  kind: ShopKind;
  icon: string;
  price: number;
  season?: Season;
  ko: string;
  en: string;
}
export const SHOP: ShopItem[] = [
  { id: 'm-hotteok', kind: 'menu', season: 'winter', icon: '🥞', price: 150, ko: '호떡', en: 'Hotteok' },
  { id: 'm-strawmilk', kind: 'menu', season: 'spring', icon: '🍓', price: 150, ko: '딸기우유', en: 'Berry milk' },
  { id: 'm-bingsu', kind: 'menu', season: 'summer', icon: '🍧', price: 150, ko: '빙수', en: 'Bingsu' },
  { id: 'm-goguma', kind: 'menu', season: 'fall', icon: '🍠', price: 150, ko: '군고구마', en: 'Sweet potato' },
  { id: 'd-plant', kind: 'deco', icon: '🪴', price: 60, ko: '화분', en: 'Plant' },
  { id: 'd-bell', kind: 'deco', icon: '🔔', price: 80, ko: '문 종', en: 'Door bell' },
  { id: 'd-flowers', kind: 'deco', icon: '💐', price: 90, ko: '꽃병', en: 'Flowers' },
  { id: 'd-lamp', kind: 'deco', icon: '🏮', price: 120, ko: '등불', en: 'Lantern' },
  { id: 'd-clock', kind: 'deco', icon: '🕰️', price: 150, ko: '벽시계', en: 'Wall clock' },
  { id: 'd-teddy', kind: 'deco', icon: '🧸', price: 180, ko: '곰 인형', en: 'Teddy' },
  { id: 'd-tree', kind: 'deco', icon: '🎄', price: 220, ko: '작은 트리', en: 'Little tree' },
];

/** Back-planning templates: steps from a deadline, each with how many days before it they land. */
export type TemplateId = 'paper' | 'talk' | 'exam';
export const TEMPLATES: Record<TemplateId, { ko: string; en: string; steps: { ko: string; en: string; before: number }[] }> = {
  paper: { ko: '논문 제출', en: 'Paper submission', steps: [
    { ko: '실험 마무리', en: 'Finish experiments', before: 14 },
    { ko: '그림 만들기', en: 'Make figures', before: 10 },
    { ko: '초안 쓰기', en: 'Write the draft', before: 6 },
    { ko: '교정하고 제출 준비', en: 'Proofread and prepare', before: 2 },
  ] },
  talk: { ko: '발표 준비', en: 'Talk prep', steps: [
    { ko: '자료 조사', en: 'Gather material', before: 7 },
    { ko: '슬라이드 만들기', en: 'Build slides', before: 4 },
    { ko: '리허설', en: 'Rehearse', before: 1 },
  ] },
  exam: { ko: '시험 공부', en: 'Exam study', steps: [
    { ko: '1회독', en: 'First pass', before: 14 },
    { ko: '2회독', en: 'Second pass', before: 8 },
    { ko: '문제 풀이', en: 'Practice questions', before: 4 },
    { ko: '오답 정리', en: 'Review mistakes', before: 1 },
  ] },
};

export const PERIOD_COLORS = ['#F7C6C7', '#C9E4F5', '#CDEBD9', '#F8E1A8', '#E0D4F5'];
