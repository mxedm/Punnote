import DatabaseService from './DatabaseService';
import { lastAt, outingsOf } from './history';
import { elapsed, moveTo, newRun, resume, secondsOn, start, stop } from './run';
import { readTags } from './tags';

const MIN = 60_000;

test('each bit is credited with the time it was up, across pauses and going back', () => {
  let run = start(newRun(1), 0);
  run = moveTo(run, 2, 2 * MIN);
  run = stop(run, 3 * MIN);
  run = start(run, 10 * MIN);
  run = moveTo(run, 1, 11 * MIN);
  run = stop(moveTo(run, 1, 12 * MIN), 12 * MIN);
  expect(secondsOn(run, 1)).toBe(180);
  expect(secondsOn(run, 2)).toBe(120);
  expect(elapsed(run, 99 * MIN)).toBe(5 * MIN);
});

test('a run survives the app being closed, but not a forgotten clock', () => {
  const run = moveTo(start(newRun(1), 0), 2, 2 * MIN);
  expect(elapsed(resume(run, [1, 2], 5 * MIN)!, 5 * MIN)).toBe(5 * MIN);
  const nextDay = 24 * 60 * MIN;
  expect(elapsed(resume(run, [1, 2], nextDay)!, nextDay)).toBe(2 * MIN);
  expect(resume(run, [1], 5 * MIN)).toBeNull();
});

const show = (id: number, venue: string, showdate: string, setlistID = 10) => ({ id, title: `Show ${id}`, venue, showdate, setlistID }) as any;
const play = (id: number, bitID: number, showID: number, date: string) =>
  ({ id, bitID, setlistID: 10, showID, title: 'Gone show', venue: 'Old Bar', date, seconds: 90 });
const setlistItems = [1, 2].map(bitID => ({ id: bitID, order: bitID, bitID, setlistID: 10, plaintext: '', isPlaintext: false }));
const now = new Date('2026-06-01T12:00');

test('history uses what was performed, and falls back to the setlist for shows that were not recorded', () => {
  const shows = [show(20, 'Cellar', '2026-05-01T20:00'), show(21, 'Attic', '2026-05-08T20:00'), show(22, 'Attic', '2026-07-01T20:00')];
  const plays = [play(1, 1, 20, '2026-05-01T20:10')];
  expect(outingsOf(1, { shows, setlistItems, plays }, now).map(o => [o.venue, o.seconds])).toEqual([['Attic', null], ['Cellar', 90]]);
  // On the setlist at the Cellar, but skipped on the night.
  expect(outingsOf(2, { shows, setlistItems, plays }, now).map(o => o.venue)).toEqual(['Attic']);
});

test('a deleted show stays in the history, and practice never counts as a venue', () => {
  const plays = [play(1, 1, 99, '2026-05-01T20:10'), play(2, 1, 0, '2026-05-02T10:00')];
  const outings = outingsOf(1, { shows: [], setlistItems: [], plays }, now);
  expect(outings.map(o => o.practice)).toEqual([true, false]);
  expect(lastAt([' old bar '], outings)?.title).toBe('Gone show');
  expect(lastAt(['', 'Cellar'], outings)).toBeUndefined();
});

test('tags are trimmed, and differ by more than capitals', () => {
  expect(readTags(' new, Clean,clean,, crowd  work')).toEqual(['new', 'Clean', 'crowd work']);
  expect(readTags(undefined)).toEqual([]);
});

describe('stored data', () => {
  const bit = (id: number, length: number) => ({ id, title: `Bit ${id}`, content: '', notes: '', length, rating: 0 });
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('bits', JSON.stringify([bit(1, 60), bit(2, 60)]));
    localStorage.setItem('setlists', JSON.stringify([{ id: 10, title: 'Tight ten', goalLength: 10 }]));
    localStorage.setItem('setlistItems', JSON.stringify(setlistItems));
  });

  test('a copied setlist has its own items', async () => {
    const copy = await DatabaseService.copySetlist(10);
    expect(await DatabaseService.getSetlist(copy)).toMatchObject({ title: 'Tight ten copy', goalLength: 10 });
    await DatabaseService.removeSetlist(copy);
    expect((await DatabaseService.getSetlistItems()).map(item => item.id)).toEqual([1, 2]);
  });

  test('saving a run changes lengths only when asked, and deleting a bit deletes its plays', async () => {
    const run = [{ ...play(0, 1, 20, now.toISOString()) }];
    await DatabaseService.addPlays(run, false);
    expect((await DatabaseService.getBits()).map(b => b.length)).toEqual([60, 60]);
    await DatabaseService.addPlays(run, true);
    expect((await DatabaseService.getBits()).map(b => b.length)).toEqual([90, 60]);
    expect((await DatabaseService.getPlays()).map(p => p.id)).toEqual([1, 2]);
    await DatabaseService.removeBit(1);
    expect(await DatabaseService.getPlays()).toEqual([]);
  });
});
