import Papa from 'papaparse';
import type { Bit, Play, Setlist, SetlistItem, Show } from './DatabaseService';
import { readTags } from './tags';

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

// Dates are kept as strings, which is how they come back from JSON storage.
const date = (value: unknown): Date => {
  const raw = value instanceof Date && !isNaN(value.getTime()) ? value.toISOString() : text(value);
  const valid = raw !== '' && !isNaN(new Date(raw).getTime());
  return (valid ? raw : '') as unknown as Date;
};

/*
 * These also run on data already on the device: restores made by older versions
 * could store numeric titles (a bit called "1984"), nulls, and a show type of "show".
 */
export const normalizeBit = (row: Row): Bit => ({
  id: number(row.id),
  title: text(row.title),
  content: text(row.content),
  notes: text(row.notes),
  length: number(row.length),
  rating: number(row.rating),
  tags: readTags(row.tags),
  archive: flag(row.archive),
  created: date(row.created),
  modified: date(row.modified),
  revision: number(row.revision),
});

export const normalizeSetlist = (row: Row): Setlist => ({
  id: number(row.id),
  title: text(row.title),
  goalLength: number(row.goalLength),
  archive: flag(row.archive),
  created: date(row.created),
  modified: date(row.modified),
  revision: number(row.revision),
});

export const normalizeSetlistItem = (row: Row): SetlistItem => ({
  id: number(row.id),
  order: number(row.order),
  bitID: text(row.bitID) === '' ? undefined : number(row.bitID),
  plaintext: text(row.plaintext),
  setlistID: number(row.setlistID),
  isPlaintext: flag(row.isPlaintext),
});

export const normalizeShow = (row: Row): Show => ({
  id: number(row.id),
  title: text(row.title),
  venue: text(row.venue),
  notes: text(row.notes),
  showdate: date(row.showdate),
  setlength: number(row.setlength),
  compensation: number(row.compensation),
  mediaurl: text(row.mediaurl),
  type: text(row.type) === 'show' ? '' : text(row.type),
  setlistID: number(row.setlistID),
  rating: number(row.rating),
  archive: flag(row.archive),
  created: date(row.created),
  modified: date(row.modified),
  revision: number(row.revision),
});

export const normalizePlay = (row: Row): Play => ({
  id: number(row.id),
  bitID: number(row.bitID),
  setlistID: number(row.setlistID),
  showID: number(row.showID),
  title: text(row.title),
  venue: text(row.venue),
  date: date(row.date) as unknown as string,
  seconds: number(row.seconds),
});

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
    if (number(row.id) === 0) {
      skipped++;
      continue;
    }
    switch (row.type) {
      case 'bit':
        data.bits.push(normalizeBit(row));
        break;
      case 'setlist':
        data.setlists.push(normalizeSetlist(row));
        break;
      case 'setlistItem':
        data.setlistItems.push(normalizeSetlistItem(row));
        break;
      case 'show':
        // Older backups have no showType column; the show type was never saved in them.
        data.shows.push(normalizeShow({ ...row, type: row.showType }));
        break;
      case 'play':
        data.plays.push(normalizePlay(row));
        break;
      default:
        skipped++;
    }
  }

  if (data.bits.length + data.setlists.length + data.shows.length === 0) {
    throw new Error('There are no bits, setlists or shows in this file.');
  }
  return { data, skipped };
};
