import type { Bit } from './database';

/** Reads tags from a list, or from the comma-separated text used in backups. */
export const readTags = (value: unknown): string[] => {
  const list = Array.isArray(value) ? value : String(value ?? '').split(',');
  const tags: string[] = [];
  for (const entry of list) {
    const tag = String(entry).replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    if (tag && !tags.some(other => other.toLowerCase() === tag.toLowerCase())) tags.push(tag);
  }
  return tags;
};

export const allTags = (bits: Bit[]): string[] =>
  readTags(bits.flatMap(bit => bit.tags)).sort((a, b) => a.localeCompare(b));

export const hasTags = (bit: Bit, wanted: string[]): boolean =>
  wanted.every(tag => bit.tags.some(own => own.toLowerCase() === tag.toLowerCase()));

/** Adds a tag to a list, or takes it out if it is already there. */
export const toggleTag = (tags: string[], tag: string): string[] =>
  tags.includes(tag) ? tags.filter(other => other !== tag) : [...tags, tag];
