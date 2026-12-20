export type Lang = 'ko' | 'en';
export type Species = 'female' | 'male' | 'dog' | 'cat' | 'rabbit' | 'bear' | 'hamster' | 'penguin';
export type Outfit = 'apron' | 'coat' | 'casual' | 'school' | 'scrubs' | 'lab' | 'pajama' | 'sport';
export type Mood = 'normal' | 'happy' | 'sleepy';
export type Season = 'spring' | 'summer' | 'fall' | 'winter';
export type Category = 'study' | 'research' | 'clinic' | 'health' | 'life';
export type ItemKind = 'task' | 'event' | 'dday';

export interface Profile {
  name: string;
  shopName: string;
  species: Species;
  outfit: Outfit;
  stars: number;
  coins: number;
  streak: number;
  lastClosedDate: string | null;
  createdAt: number;
}

export interface Step {
  title: string;
  done: boolean;
}

/** One thing on the planner: a task to do, a timed event, or a D-day deadline. */
export interface Item {
  id: string;
  title: string;
  kind: ItemKind;
  category: Category;
  /** Day it is planned for (YYYY-MM-DD). For a D-day, the deadline day. */
  date: string;
  time?: string;
  steps: Step[];
  done: boolean;
  /** Logical day it was completed. */
  doneDate?: string;
  /** Show on the D-day strip and in reminders. */
  showDday: boolean;
  createdAt: number;
}

export type HabitType = 'exercise' | 'meal';

export interface Habit {
  id: string;
  type: HabitType;
  name: string;
  target: number;
  unit: string;
}

export type WidgetType = 'schedule' | 'dday' | 'summary' | 'exercise' | 'meal' | 'water';

export interface WidgetCfg {
  type: WidgetType;
  visible: boolean;
}

export interface DayLog {
  /** Coins given per task id today, so an undo can take back exactly that. */
  coinsByTask: Record<string, number>;
  paidCount: number;
  chests: number[];
  coinsEarned: number;
  starsEarned: number;
  closed: boolean;
}

export interface Settings {
  lang: Lang;
  seasonAuto: boolean;
  season: Season;
  motion: boolean;
}

export interface AppState {
  version: 1;
  profile: Profile | null;
  items: Item[];
  habits: Habit[];
  /** date -> habitId -> value */
  habitLogs: Record<string, Record<string, number>>;
  /** date -> water cups */
  water: Record<string, number>;
  dayLogs: Record<string, DayLog>;
  widgets: WidgetCfg[];
  dex: Record<string, string>;
  settings: Settings;
  updatedAt: number;
}
