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
  /** Shop items bought with coins. */
  owned?: string[];
  /** Shop decorations currently on show. */
  deco?: string[];
}

/** How a repeating to-do comes back: every day, on chosen weekdays (0 = Sunday), or every N days. */
export type Repeat = { kind: 'daily' } | { kind: 'weekly'; days: number[] } | { kind: 'every'; n: number };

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
  /** Deadline (YYYY-MM-DD), kept apart from the day it is planned for. D-days count to this. */
  due?: string;
  /** Set on a repeating template; the template itself never shows as an order. */
  repeat?: Repeat;
  /** Copy of a repeating template made for one day. */
  seriesId?: string;
  /** Step task made by working back from a bigger deadline. */
  parentId?: string;
  /** A deadline the person said they missed: kept as a record, no reward, no penalty. */
  missed?: boolean;
  /** Repeat templates stop making copies after this day (when deleted from "this day on"). */
  until?: string;
}

export type GameId = 'fish' | 'cake' | 'pairs' | 'pop';

/** 'routine' is anything else the person does daily; it shows in the routine card on the to-do tab. */
export type HabitType = 'exercise' | 'meal' | 'routine';

export interface Habit {
  id: string;
  type: HabitType;
  name: string;
  target: number;
  unit: string;
  /** Set on something done just once: it only shows on this day (YYYY-MM-DD). */
  day?: string;
}

export type WidgetType = 'schedule' | 'dday' | 'summary' | 'exercise' | 'meal' | 'water'
  | 'sleep' | 'caffeine' | 'focus' | 'mood' | 'meds' | 'questions' | 'papers' | 'rotation' | 'streak' | 'note' | 'counter' | 'spend';

/** One line in the shop ledger. */
export interface Spend { id: string; day: string; amount: number; cat: string; createdAt: number }

/** A counter the person makes: name, icon, unit, daily goal and how much one tap adds. */
export interface CounterCfg {
  id: string;
  name: string;
  icon: string;
  unit: string;
  goal: number;
  step: number;
}

/** Settings for the widget library. */
export interface WidgetSettings {
  /** Goal per widget (sleep hours, caffeine limit, questions, papers per week, focus minutes). */
  goals?: Partial<Record<WidgetType, number>>;
  /** Groups taken out of the routine card. Their home widgets stay. */
  routineHide?: HabitType[];
  meds?: string[];
  counters?: CounterCfg[];
  /** Reading list for the papers widget. */
  readingList?: { id: string; title: string; doneDate?: string }[];
  /** Monthly spending budget for the ledger widget. */
  budget?: number;
}

export interface WidgetCfg {
  type: WidgetType;
  /** Custom counters: which counter this card shows. */
  id?: string;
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
  /** Stars given per task id today (one per task, up to the daily cap). */
  starsByTask?: Record<string, number>;
  /** Morning triage done for this day. */
  triaged?: boolean;
  /** Day off: repeats rest and the streak is kept. */
  off?: boolean;
  /** Focus minutes baked per category. */
  focus?: Partial<Record<Category, number>>;
  /** Coins from the mini-games today (capped per day). */
  gameCoins?: number;
  /** Whole completions shown so far today (first gets the long show). */
  shows?: number;
}

/** A painted stretch on the calendar: a rotation, an exam block, a holiday. */
export interface Period {
  id: string;
  label: string;
  start: string;
  end: string;
  color: string;
  /** normal, light (50% goal) or off (day off every day). */
  mode: 'normal' | 'light' | 'off';
}

/** The focus baking timer in progress. Kept in state so a reload doesn't lose it. */
export interface FocusRun {
  startedAt: number;
  minutes: number;
  itemId?: string;
  category: Category;
  /** Set when the person left the app for a while: the batch comes out a bit burnt. */
  burnt?: boolean;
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
  /** Which default home layout this save has been given; see `upgradeHome`. */
  homeV?: number;
  /** day -> metric key -> value (sleep, caffeine, mood, questions, papers, med:<i>, c:<counter id>) */
  metrics?: Record<string, Record<string, number>>;
  /** day the person woke up -> bed and wake times (HH:MM); the hours themselves are the `sleep` metric */
  sleepAt?: Record<string, { bed: string; wake: string }>;
  /** Best score per mini-game (for pairs, the fewest tries). */
  gameBest?: Partial<Record<GameId, number>>;
  /** day -> one-line note */
  notes?: Record<string, string>;
  spending?: Spend[];
  widgetSettings?: WidgetSettings;
  dex: Record<string, string>;
  periods?: Period[];
  focus?: FocusRun | null;
  gcal?: GcalState;
  settings: Settings;
  updatedAt: number;
}

/** One Google calendar on the account (mine, family, holidays...). */
export interface GCal {
  id: string;
  name: string;
  color: string;
  /** Show its events in the planner. */
  on: boolean;
  /** The person can add or change events in it. */
  writable: boolean;
  primary?: boolean;
}

/** A Google Calendar event brought into the planner. `end` is the last day it covers (inclusive). */
export interface GEvent {
  id: string;
  cal: string;
  title: string;
  date: string;
  end: string;
  allDay: boolean;
  time?: string;
  endTime?: string;
  link?: string;
}

export interface GcalState {
  calendars: GCal[];
  events: GEvent[];
  /** Calendar that planner items are written to; null = don't write. */
  pushTo?: string | null;
  /** planner item id -> the Google event made from it */
  pushed: Record<string, { e: string; c: string; sig: string }>;
  /** Google events shown as D-days */
  ddays?: string[];
  syncedAt?: number;
}
