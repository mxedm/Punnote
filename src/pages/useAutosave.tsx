import React, { useEffect, useRef, useState } from 'react';

type SaveState = 'idle' | 'saved' | 'error';

/**
 * Saves on every change, so nothing is lost by leaving the page.
 * Call markLoaded with the stored values when they are read; nothing saves before that.
 */
export function useAutosave<T>(values: T, save: (values: T) => Promise<void>) {
  const saved = useRef<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const current = JSON.stringify(values);

  useEffect(() => {
    if (saved.current === null || saved.current === current) return;
    save(values).then(
      () => {
        saved.current = current;
        setSaveState('saved');
      },
      error => {
        console.error('Autosave failed:', error);
        setSaveState('error');
      }
    );
  }, [current]);

  const markLoaded = (loaded: T) => {
    saved.current = JSON.stringify(loaded);
    setSaveState('idle');
  };

  return { saveState, markLoaded };
}

const messages: Record<SaveState, string> = {
  idle: 'Changes are saved automatically.',
  saved: 'Saved.',
  error: 'Your last change could not be saved. Copy your text somewhere safe before leaving this page.',
};

export const SaveStatus: React.FC<{ state: SaveState }> = ({ state }) => (
  <p className='ion-text-center' role='status'>{messages[state]}</p>
);
