import type { Play, SetlistItem, Show } from './DatabaseService';
import { readDate } from '../format';

export interface Outing {
  key: string;
  date: Date;
  /** Empty for a practice run. */
  title: string;
  venue: string;
  practice: boolean;
  /** Null when the bit was on the setlist but Play did not time it. */
  seconds: number | null;
}

interface Records { shows: Show[]; setlistItems: SetlistItem[]; plays: Play[] }

/**
 * Everywhere a bit has been done, latest first. Shows recorded in Play count the bits that were actually
 * performed. Past shows that were not recorded count everything on their setlist.
 */
export const outingsOf = (bitID: number, { shows, setlistItems, plays }: Records, now = new Date()): Outing[] => {
  const outings = new Map<string, Outing>();
  for (const play of plays) {
    const date = readDate(play.date);
    if (play.bitID !== bitID || !date) continue;
    const show = shows.find(({ id }) => id === play.showID);
    const key = play.showID ? `show${play.showID}` : `play${play.id}`;
    const seen = outings.get(key);
    if (seen && seen.date > date) continue;
    outings.set(key, {
      key, date, seconds: play.seconds, practice: !play.showID,
      title: show?.title ?? play.title, venue: show?.venue ?? play.venue,
    });
  }
  const recorded = new Set(plays.map(play => play.showID));
  const onSetlists = new Set(setlistItems.filter(item => item.bitID === bitID).map(item => item.setlistID));
  for (const show of shows) {
    const date = readDate(show.showdate);
    if (!date || date > now || recorded.has(show.id) || !onSetlists.has(show.setlistID)) continue;
    outings.set(`show${show.id}`, {
      key: `show${show.id}`, date, title: show.title, venue: show.venue, practice: false, seconds: null,
    });
  }
  return [...outings.values()].sort((a, b) => b.date.getTime() - a.date.getTime());
};

const place = (venue: string) => venue.trim().toLowerCase();

/** The last time a bit was done at any of these venues. */
export const lastAt = (venues: string[], outings: Outing[]): Outing | undefined => {
  const places = venues.map(place).filter(Boolean);
  return outings.find(outing => !outing.practice && places.includes(place(outing.venue)));
};
