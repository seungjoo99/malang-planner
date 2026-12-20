import type { Season } from '../data/types';
import { PixelDessert } from './Pixel';

/** Small pixel dessert for the season (from the design thread's pixel sheet). */
export function Dessert({ season, size = 40 }: { season: Season; size?: number }) {
  return <PixelDessert season={season} size={size} />;
}
