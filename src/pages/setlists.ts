import type { Bit, SetlistItem } from './database';
import { titleOf } from '../format';

export interface SetEntry extends SetlistItem {
  /** Missing for a reminder, or a bit that no longer exists. */
  bit?: Bit;
  name: string;
  length: number;
}

/** What is in a setlist, in order. */
export const entriesOf = (setlistID: number, { setlistItems, bits }: { setlistItems: SetlistItem[]; bits: Bit[] }): SetEntry[] =>
  setlistItems
    .filter(item => item.setlistID === setlistID)
    .sort((a, b) => a.order - b.order)
    .map(item => {
      const bit = item.isPlaintext ? undefined : bits.find(({ id }) => id === item.bitID);
      const name = item.isPlaintext ? item.plaintext : bit ? titleOf(bit) : '(deleted bit)';
      return { ...item, bit, name, length: bit?.length ?? 0 };
    });
