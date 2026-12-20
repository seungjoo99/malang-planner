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
export const LEVEL_STARS = [0, 0, 5, 15, 25, 40, 55, 75, 95, 120, 150, 185, 225, 270, 330, 400, 470, 550, 630, 710, 800];
export const MAX_LEVEL = LEVEL_STARS.length - 1;

/** Dex cards open at these star totals. */
export const DEX_STARS = [5, 10, 15, 30, 60, 100, 200, 365, 500, 700, 1000, 1500];

export const REWARD = {
  taskCoins: 10,
  stepCoins: 3,
  maxPaidTasksPerDay: 20,
  habitCoins: 5,
  chests: [
    { at: 50, coins: 20, stars: 0 },
    { at: 80, coins: 40, stars: 1 },
    { at: 100, coins: 30, stars: 2 },
  ],
  /** Hour of day when a new planner day starts (late-night study counts for the day before). */
  dayStartHour: 4,
};
