import { useEffect, useRef } from 'react';
import { useIonViewWillLeave } from '@ionic/react';

/** Keeps the screen on until the returned function is called. Not every browser can; everything else still works. */
const keepScreenOn = () => {
  const lock = navigator.wakeLock?.request('screen');
  lock?.catch(() => undefined);
  return () => { lock?.then(held => held.release()).catch(() => undefined); };
};

/** Keeps the screen on while busy, until the page is left. */
export const useScreenOn = (busy: boolean) => {
  const letSleep = useRef(() => {});

  // The browser drops the lock whenever the app is hidden, so ask again on return.
  useEffect(() => {
    if (!busy) return;
    const hold = () => {
      if (document.visibilityState !== 'visible') return;
      letSleep.current();
      letSleep.current = keepScreenOn();
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      document.removeEventListener('visibilitychange', hold);
      letSleep.current();
    };
  }, [busy]);

  useIonViewWillLeave(() => letSleep.current());
};
