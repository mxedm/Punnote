import 'fake-indexeddb/auto';
import { addMark, changes, deleteRecording, fileNameOf, listRecordings, loadRecording, Mark, savePiece } from './recordings';

const mark = (at: number, itemID: number): Mark => ({ at, itemID, name: `Item ${itemID}` });
const recording = (id: number, seconds = 5) => ({ id, title: 'Tight ten', type: 'audio/mp4', seconds, bytes: 2, marks: [] });
const sound = (...bytes: number[]) => new Uint8Array(bytes).buffer;

test('bits that were only tapped past leave no mark', () => {
  const marks = [mark(0, 1), mark(60, 2), mark(62, 3), mark(130, 4)].reduce(addMark, []);
  expect(marks.map(({ itemID }) => itemID)).toEqual([1, 3, 4]);
  // On to the next bit by mistake, and straight back.
  expect([mark(0, 1), mark(60, 2), mark(62, 1)].reduce(addMark, [])).toEqual([mark(0, 1)]);
});

test('file names are safe to save', () => {
  const file = { ...recording(new Date(2026, 11, 30, 21).getTime()), title: 'Late: 7/8 "mic"?' };
  expect(fileNameOf(file)).toBe('2026-12-30--Late 7 8 mic.m4a');
  expect(fileNameOf({ ...file, title: ' ', type: 'audio/webm;codecs=opus' })).toBe('2026-12-30--Recording.webm');
});

test('pieces are kept in order, and deleting takes only its own', async () => {
  for (let index = 0; index < 12; index++) await savePiece(recording(1, index), index, sound(index));
  await savePiece(recording(2), 0, sound(99));
  expect((await listRecordings()).map(({ id, seconds }) => [id, seconds])).toEqual([[2, 5], [1, 11]]);
  expect((await loadRecording(1))?.sound.size).toBe(12);

  let told = 0;
  changes.addEventListener('change', () => told++);
  await deleteRecording(1);
  expect(told).toBe(1);
  expect(await loadRecording(1)).toBeNull();
  expect((await loadRecording(2))?.sound.size).toBe(1);
});
