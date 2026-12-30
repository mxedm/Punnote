import { useEffect, useRef, useState } from 'react';
import { useIonViewWillEnter } from '@ionic/react';
import { useParams } from 'react-router-dom';
import type { BackupData } from './backup';
import { getAll, ItemTable, update } from './database';

/**
 * Everything on the device, read again on every visit because pages wait in their tabs. Null until it is read.
 * List what onLoad uses in deps: Ionic can reuse a page for another id.
 */
export function useStored(onLoad?: (data: BackupData) => void, deps: unknown[] = []) {
  const [data, setData] = useState<BackupData | null>(null);
  const reload = async () => {
    const found = await getAll();
    setData(found);
    return found;
  };
  useIonViewWillEnter(() => { reload().then(onLoad); }, deps);
  return { data, reload };
}

/**
 * The bit, setlist or show whose id is in the address, open for editing.
 * Saves on every change, so nothing is lost by leaving the page.
 */
export function useItem<T extends ItemTable>(table: T) {
  type Row = BackupData[T][number];
  const id = Number(useParams<{ id: string }>().id);
  const [item, setItem] = useState<Row | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const saved = useRef('null');

  const { data, reload } = useStored(all => {
    const found = (all[table] as Row[]).find(row => row.id === id) ?? null;
    saved.current = JSON.stringify(found);
    setSaveError(null);
    setItem(found);
  }, [id]);

  const current = JSON.stringify(item);
  useEffect(() => {
    if (!item) return;
    if (saved.current === current) {
      setSaveError(null);
      return;
    }
    update(table, item).then(
      () => {
        saved.current = current;
        setSaveError(null);
      },
      error => {
        console.error('Autosave failed:', error);
        setSaveError('Your last change could not be saved. Copy your text somewhere safe before leaving this page.');
      }
    );
  }, [current]);

  const change = (part: Partial<Row>) => setItem(old => old && { ...old, ...part });

  return { id, item, change, saveError, data, reload };
}
