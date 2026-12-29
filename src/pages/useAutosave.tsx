import { useEffect, useRef, useState } from 'react';

/**
 * Saves on every change, so nothing is lost by leaving the page.
 * Call markLoaded with the stored values when they are read; nothing saves before that.
 */
export function useAutosave<T>(values: T, save: (values: T) => Promise<void>) {
  const saved = useRef<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const current = JSON.stringify(values);

  useEffect(() => {
    if (saved.current === null || saved.current === current) return;
    save(values).then(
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

  const markLoaded = (loaded: T) => {
    saved.current = JSON.stringify(loaded);
    setSaveError(null);
  };

  return { saveError, markLoaded };
}
