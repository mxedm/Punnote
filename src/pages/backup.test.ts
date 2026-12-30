import * as db from './database';
import { createBackup, parseBackup } from './backup';

const when = '2024-01-01T19:00:00.000Z';
const stamps = { archive: false, created: when, modified: when, revision: 2 };
const data = {
  bits: [
    { id: 1, title: '1984', content: 'He said, "hi"\nthen left;\ttrue', notes: '007', length: 90, rating: 3, tags: ['clean', 'crowd work'], ...stamps },
    { id: 2, title: 'true', content: '', notes: '', length: 0, rating: 0, tags: [], ...stamps, archive: true },
  ],
  setlists: [{ id: 10, title: 'Friday', goalLength: 5, ...stamps }],
  setlistItems: [
    { id: 1, order: 1, bitID: 1, plaintext: '', setlistID: 10, isPlaintext: false },
    { id: 2, order: 2, bitID: undefined, plaintext: '42', setlistID: 10, isPlaintext: true },
  ],
  shows: [{
    id: 20, title: 'Mic night', venue: 'Bar', notes: '', showdate: when, setlength: 5, compensation: 20,
    mediaurl: '', type: 'Showcase', setlistID: 10, rating: 4, ...stamps,
  }],
  plays: [{ id: 1, bitID: 1, setlistID: 10, showID: 20, title: 'Mic night', venue: 'Bar', date: when, seconds: 97 }],
};

// Header and rows as written by the app before this change, including the doubled "type" column.
const legacy = [
  'id,title,content,notes,length,rating,archive,created,modified,revision,type,order,bitID,plaintext,setlistID,isPlaintext,goalLength,venue,showdate,setlength,compensation,mediaurl,type',
  `1,1984,"one, two\nthree",,90,3,false,${when},${when},0,bit,,,,,,,,,,,,bit`,
  `10,Friday,,,,,false,${when},${when},0,setlist,,,,,,5,,,,,,setlist`,
  '1,,,,,,,,,,setlistItem,1,1,,10,false,,,,,,,setlistItem',
  `20,Mic,,,,0,true,${when},${when},0,show,,,,10,,,Bar,${when},5,20,,show`,
].join('\r\n');

beforeEach(() => localStorage.clear());

test('a backup restores exactly what was saved', () => {
  expect(parseBackup(createBackup(data))).toEqual({ data, skipped: 0 });
});

test('backups from earlier versions still load', () => {
  const { data: old, skipped } = parseBackup(legacy);
  expect(skipped).toBe(0);
  expect(old.bits[0]).toMatchObject({ id: 1, title: '1984', content: 'one, two\nthree', notes: '', length: 90, tags: [] });
  expect(old.plays).toEqual([]);
  expect(old.setlists[0]).toMatchObject({ id: 10, title: 'Friday', goalLength: 5 });
  expect(old.setlistItems[0]).toMatchObject({ bitID: 1, setlistID: 10, isPlaintext: false });
  expect(old.shows[0]).toMatchObject({ venue: 'Bar', compensation: 20, setlistID: 10, archive: true, type: '' });
});

test('accepts a file re-saved by a spreadsheet', () => {
  const resaved = '\uFEFFid;title;archive;type\r\n1;Airport;TRUE;bit\r\n;;;\r\n';
  const { data: found } = parseBackup(resaved);
  expect(found.bits).toHaveLength(1);
  expect(found.bits[0]).toMatchObject({ title: 'Airport', archive: true });
});

test.each([
  ['an unrelated CSV', 'name,qty\nmilk,2\n'],
  ['an empty file', ''],
  ['a backup with no rows', legacy.split('\r\n')[0]],
  ['a file cut off mid-joke', legacy.slice(0, legacy.indexOf('two'))],
])('rejects %s', (_name, csv) => {
  expect(() => parseBackup(csv)).toThrow();
});

test('a failed restore puts the previous data back', async () => {
  await db.replaceAll(data);
  const roomy = 'x'.repeat(3_000_000);
  const tooBig = { ...parseBackup(legacy).data, shows: [{ ...data.shows[0], notes: roomy + roomy }] };
  await expect(db.replaceAll(tooBig)).rejects.toThrow();
  expect(await db.getAll()).toEqual(data);
});

test('a restore only has to fit once the old data is gone', async () => {
  // Each fits on the device alone, but the old bits and the new shows do not fit together.
  const big = 'x'.repeat(3_000_000);
  await db.replaceAll({ ...data, bits: [{ ...data.bits[0], content: big }] });
  await db.replaceAll({ ...data, bits: [], shows: [{ ...data.shows[0], notes: big }] });
  expect((await db.getAll()).shows[0].notes).toHaveLength(big.length);
});

test('repairs data damaged by an earlier restore', async () => {
  localStorage.setItem('bits', JSON.stringify([{ id: 1, title: 1984, notes: null, created: null }]));
  expect((await db.getAll()).bits[0]).toMatchObject({ title: '1984', notes: '', created: '' });
});

test('deleting a bit removes it from setlists', async () => {
  await db.replaceAll(data);
  await db.remove('bits', 1);
  expect((await db.getAll()).setlistItems.map(item => item.id)).toEqual([2]);
});
