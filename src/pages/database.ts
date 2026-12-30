import { BackupData, normalize } from './backup';
import { readStored, store } from './storage';

/** What every bit, setlist and show has. Dates are ISO strings, or '' when missing. */
export interface Item {
  id: number;
  title: string;
  archive: boolean;
  created: string;
  modified: string;
  revision: number;
}

export interface Bit extends Item {
  content: string;
  notes: string;
  length: number;
  rating: number;
  tags: string[];
}

export interface Setlist extends Item {
  /** In minutes. 0 for no goal. */
  goalLength: number;
}

export interface SetlistItem {
  id: number;
  order: number;
  bitID?: number;
  plaintext: string;
  setlistID: number;
  isPlaintext: boolean;
}

export interface Show extends Item {
  venue: string;
  notes: string;
  showdate: string;
  setlength: number;
  compensation: number;
  mediaurl: string;
  type: string;
  setlistID: number;
  rating: number;
}

/** One bit performed once, timed in Play. Bits from the same run share a date. */
export interface Play {
  id: number;
  bitID: number;
  setlistID: number;
  /** 0 for a practice run. */
  showID: number;
  /** The show's title and venue at the time, in case the show is deleted. */
  title: string;
  venue: string;
  date: string;
  seconds: number;
}

type Table = keyof BackupData;
type Row<T extends Table> = BackupData[T][number];
/** The tables of things that have a page of their own. */
export type ItemTable = 'bits' | 'setlists' | 'shows';

const TABLES = Object.keys(normalize) as Table[];

const read = <T extends Table>(table: T): Row<T>[] =>
  (readStored<Record<string, unknown>[]>(table) ?? []).map(row => normalize[table](row));

const change = <T extends Table>(table: T, edit: (rows: Row<T>[]) => Row<T>[]) => store(table, edit(read(table)));

const nextId = (rows: { id: number }[], atLeast = 1): number =>
  rows.reduce((id, row) => Math.max(id, row.id + 1), atLeast);

const now = () => new Date().toISOString();

export const getAll = async (): Promise<BackupData> => ({
  bits: read('bits'),
  setlists: read('setlists'),
  setlistItems: read('setlistItems'),
  shows: read('shows'),
  plays: read('plays'),
});

/** Replaces everything on the device. If any part fails, the previous data is put back. */
export const replaceAll = async (data: BackupData): Promise<void> => {
  const previous = TABLES.map(table => [table, localStorage.getItem(table)] as const);
  // Cleared first, so the old and new data never have to fit on the device together.
  const clear = () => TABLES.forEach(table => localStorage.removeItem(table));
  try {
    clear();
    TABLES.forEach(table => store(table, data[table]));
  } catch (error) {
    clear();
    previous.forEach(([table, saved]) => saved !== null && localStorage.setItem(table, saved));
    throw error;
  }
};

/** Adds a bit, setlist or show, blank apart from these fields. Returns its id. */
export const add = async <T extends ItemTable>(table: T, fields: Partial<Row<T>>): Promise<number> => {
  const rows = read(table);
  const id = nextId(rows, Date.now());
  store(table, [...rows, normalize[table]({ ...fields, id, created: now(), modified: now(), revision: 0 })]);
  return id;
};

export const update = async <T extends ItemTable>(table: T, item: Row<T>): Promise<void> => {
  const rows = read(table);
  if (!rows.some(({ id }) => id === item.id)) throw new Error(`Nothing in ${table} has id ${item.id}`);
  const changed = { ...item, modified: now(), revision: (item as Item).revision + 1 };
  store(table, rows.map(row => row.id === item.id ? changed : row));
};

/** Deletes a bit, setlist or show, with whatever makes no sense without it. */
export const remove = async (table: ItemTable, id: number): Promise<void> => {
  change<Table>(table, rows => rows.filter(row => row.id !== id));
  if (table === 'bits') {
    change('setlistItems', items => items.filter(item => item.bitID !== id));
    change('plays', plays => plays.filter(play => play.bitID !== id));
  }
  if (table === 'setlists') change('setlistItems', items => items.filter(item => item.setlistID !== id));
};

/** Copies a setlist and everything in it. Returns the new setlist's id. */
export const copySetlist = async (id: number): Promise<number> => {
  const original = read('setlists').find(setlist => setlist.id === id);
  if (!original) throw new Error(`Nothing in setlists has id ${id}`);
  const setlistID = await add('setlists', { ...original, title: `${original.title} copy` });
  change('setlistItems', items => {
    const firstId = nextId(items);
    const own = items.filter(item => item.setlistID === id);
    return [...items, ...own.map((item, index) => ({ ...item, id: firstId + index, setlistID }))];
  });
  return setlistID;
};

/** Adds a bit or a reminder to the end of a setlist. */
export const addSetlistItem = async (setlistID: number, content: { bitID: number } | { plaintext: string }): Promise<void> =>
  change('setlistItems', items => {
    const order = nextId(items.filter(item => item.setlistID === setlistID).map(item => ({ id: item.order })));
    return [...items, { plaintext: '', isPlaintext: 'plaintext' in content, ...content, id: nextId(items), setlistID, order }];
  });

export const removeSetlistItem = async (id: number): Promise<void> =>
  change('setlistItems', items => items.filter(item => item.id !== id));

/** Numbers setlist items in the order their ids are given. */
export const orderSetlistItems = async (ids: number[]): Promise<void> =>
  change('setlistItems', items => items.map(item =>
    ids.includes(item.id) ? { ...item, order: ids.indexOf(item.id) + 1 } : item));

/** Records a finished run, and makes its times the bits' lengths when asked to. */
export const addPlays = async (plays: Omit<Play, 'id'>[], updateLengths: boolean): Promise<void> => {
  change('plays', saved => {
    const firstId = nextId(saved);
    return [...saved, ...plays.map((play, index) => ({ ...play, id: firstId + index }))];
  });
  if (!updateLengths) return;
  change('bits', bits => bits.map(bit => {
    const play = plays.find(({ bitID }) => bitID === bit.id);
    return play && play.seconds !== bit.length ? { ...bit, length: play.seconds, modified: now() } : bit;
  }));
};
