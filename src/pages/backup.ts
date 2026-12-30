import Papa from 'papaparse';
import type { Bit, Item, Play, Setlist, SetlistItem, Show } from './database';
import { readTags } from './tags';
import { readDate } from '../format';

export interface BackupData {
  bits: Bit[];
  setlists: Setlist[];
  setlistItems: SetlistItem[];
  shows: Show[];
  plays: Play[];
}

export interface ParsedBackup {
  data: BackupData;
  /** Rows that were not blank but could not be read. */
  skipped: number;
}

type Row = Record<string, unknown>;

const text = (value: unknown): string =>
  value === null || value === undefined ? '' : String(value);

const number = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const flag = (value: unknown): boolean =>
  value === true || text(value).trim().toLowerCase() === 'true';

const date = (value: unknown): string => readDate(value) ? text(value) : '';

const item = (row: Row): Item => ({
  id: number(row.id),
  title: text(row.title),
  archive: flag(row.archive),
  created: date(row.created),
  modified: date(row.modified),
  revision: number(row.revision),
});

/*
 * Turn a stored or backed-up row into a complete one. Data on the device needs it too: restores made by
 * older versions could store numeric titles (a bit called "1984"), nulls, and a show type of "show".
 */
export const normalize: { [T in keyof BackupData]: (row: Row) => BackupData[T][number] } = {
  bits: (row): Bit => ({
    ...item(row),
    content: text(row.content),
    notes: text(row.notes),
    length: number(row.length),
    rating: number(row.rating),
    tags: readTags(row.tags),
  }),
  setlists: (row): Setlist => ({
    ...item(row),
    goalLength: number(row.goalLength),
  }),
  setlistItems: (row): SetlistItem => ({
    id: number(row.id),
    order: number(row.order),
    bitID: text(row.bitID) === '' ? undefined : number(row.bitID),
    plaintext: text(row.plaintext),
    setlistID: number(row.setlistID),
    isPlaintext: flag(row.isPlaintext),
  }),
  shows: (row): Show => ({
    ...item(row),
    venue: text(row.venue),
    notes: text(row.notes),
    showdate: date(row.showdate),
    setlength: number(row.setlength),
    compensation: number(row.compensation),
    mediaurl: text(row.mediaurl),
    type: text(row.type) === 'show' ? '' : text(row.type),
    setlistID: number(row.setlistID),
    rating: number(row.rating),
  }),
  plays: (row): Play => ({
    id: number(row.id),
    bitID: number(row.bitID),
    setlistID: number(row.setlistID),
    showID: number(row.showID),
    title: text(row.title),
    venue: text(row.venue),
    date: date(row.date),
    seconds: number(row.seconds),
  }),
};

// "type" says what kind of row it is, so a show's own type goes in "showType".
const COLUMNS = [
  'id', 'title', 'content', 'notes', 'length', 'rating', 'archive',
  'created', 'modified', 'revision', 'type', 'order', 'bitID', 'plaintext',
  'setlistID', 'isPlaintext', 'goalLength', 'venue', 'showdate',
  'setlength', 'compensation', 'mediaurl', 'showType',
  'tags', 'showID', 'date', 'seconds',
];

export const createBackup = (data: BackupData): string =>
  Papa.unparse(
    [
      ...data.bits.map(bit => ({ ...bit, tags: bit.tags.join(', '), type: 'bit' })),
      ...data.setlists.map(setlist => ({ ...setlist, type: 'setlist' })),
      ...data.setlistItems.map(item => ({ ...item, type: 'setlistItem' })),
      ...data.shows.map(show => ({ ...show, type: 'show', showType: show.type })),
      ...data.plays.map(play => ({ ...play, type: 'play' })),
    ],
    { columns: COLUMNS }
  );

const TABLE_OF = new Map<unknown, keyof BackupData>([
  ['bit', 'bits'], ['setlist', 'setlists'], ['setlistItem', 'setlistItems'], ['show', 'shows'], ['play', 'plays'],
]);

/** Reads a backup without touching stored data. Throws if the file is not a usable backup. */
export const parseBackup = (csv: string): ParsedBackup => {
  const source = csv.replace(/^\uFEFF/, '');
  const parsed = Papa.parse<Row>(source, {
    header: true,
    skipEmptyLines: true,
    // Our own files always use commas; only guess for files re-saved by a spreadsheet.
    delimiter: /^"?id"?,/.test(source) ? ',' : '',
  });

  const fields = parsed.meta.fields ?? [];
  if (!fields.includes('id') || !fields.includes('type')) {
    throw new Error('This is not a Punnote backup file.');
  }
  if (parsed.errors.some(error => error.type === 'Quotes')) {
    throw new Error('This backup file is damaged or incomplete.');
  }

  const data: BackupData = { bits: [], setlists: [], setlistItems: [], shows: [], plays: [] };
  let skipped = 0;
  for (const row of parsed.data) {
    const table = TABLE_OF.get(row.type);
    if (!table || number(row.id) === 0) {
      skipped++;
      continue;
    }
    // Older backups have no showType column; the show type was never saved in them.
    const own = table === 'shows' ? { ...row, type: row.showType } : row;
    (data[table] as unknown[]).push(normalize[table](own));
  }

  if (data.bits.length + data.setlists.length + data.shows.length === 0) {
    throw new Error('There are no bits, setlists or shows in this file.');
  }
  return { data, skipped };
};
