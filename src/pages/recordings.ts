import fixWebmDuration from 'fix-webm-duration';
import { SKIPPED_UNDER } from './run';
import { fileDate } from '../format';

/** Where something in a set begins, in seconds from the start of the recording. */
export interface Mark { at: number; itemID: number; name: string }

/**
 * Audio is far too big for localStorage, so recordings have a database of their own, and are not in
 * backups. The sound is stored in pieces, written while it is recorded.
 */
export interface Recording {
  /** When it began, in milliseconds. */
  id: number;
  title: string;
  /** The bit that a voice note is about. Missing when a set was recorded. */
  bitID?: number;
  type: string;
  seconds: number;
  bytes: number;
  marks: Mark[];
}

const open = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('recordings', 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('about', { keyPath: 'id' });
    request.result.createObjectStore('pieces'); // by [recording id, piece number]
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

/** Opens the database each time, because phones cut long-lived connections in the background. */
const inDatabase = async <T>(mode: IDBTransactionMode, work: (about: IDBObjectStore, pieces: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(['about', 'pieces'], mode);
      const request = work(transaction.objectStore('about'), transaction.objectStore('pieces'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
};

const piecesOf = (id: number) => IDBKeyRange.bound([id], [id, []]);

/** Told whenever a recording is finished or deleted. */
export const changes = new EventTarget();
export const announce = () => changes.dispatchEvent(new Event('change'));

/** Every recording, latest first. */
export const listRecordings = async (): Promise<Recording[]> =>
  (await inDatabase<Recording[]>('readonly', about => about.getAll())).reverse();

/** Adds a piece of sound, and brings what is known about the recording up to date with it. */
export const savePiece = (recording: Recording, index: number, sound: ArrayBuffer) =>
  inDatabase('readwrite', (about, pieces) => {
    pieces.add(sound, [recording.id, index]);
    return about.put(recording);
  });

export const loadRecording = async (id: number): Promise<{ recording: Recording; sound: Blob } | null> => {
  const recording = await inDatabase<Recording | undefined>('readonly', about => about.get(id));
  if (!recording) return null;
  const { type, seconds } = recording;
  const sound = new Blob(await inDatabase<ArrayBuffer[]>('readonly', (_, pieces) => pieces.getAll(piecesOf(id))), { type });
  // Browsers leave the length out of WebM files, and other players then can't skip around in them.
  const fixed = type.includes('webm') ? await fixWebmDuration(sound, seconds * 1000, { logger: false }) : sound;
  return { recording, sound: fixed };
};

export const deleteRecording = async (id: number): Promise<void> => {
  await inDatabase('readwrite', (about, pieces) => {
    pieces.delete(piecesOf(id));
    return about.delete(id);
  });
  announce();
};

/** Adds a mark, dropping the one before it if that was only tapped past. */
export const addMark = (marks: Mark[], mark: Mark): Mark[] => {
  const last = marks[marks.length - 1];
  if (last?.itemID === mark.itemID) return marks;
  if (last && mark.at - last.at < SKIPPED_UNDER) return addMark(marks.slice(0, -1), mark);
  return [...marks, mark];
};

/** Like "2026-12-30--Tight ten.webm". */
export const fileNameOf = ({ id, title, type }: Recording): string =>
  `${fileDate(new Date(id))}--${title.replace(/[\\/:*?"<>|\s]+/g, ' ').trim() || 'Recording'}.${type.includes('mp4') ? 'm4a' : 'webm'}`;
