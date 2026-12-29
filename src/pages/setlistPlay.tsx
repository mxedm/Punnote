import React, { useEffect, useRef, useState } from 'react';
import { IonIcon, IonPage, useIonViewWillEnter, useIonViewWillLeave } from '@ionic/react';
import { chevronBack, chevronForward, close, listOutline, pause, play } from 'ionicons/icons';
import { useParams } from 'react-router-dom';
import { KeepAwake } from '@capacitor-community/keep-awake';
import DatabaseService, { Bit, Setlist, SetlistItem } from './DatabaseService';
import { TimeBar, useBack } from '../components/ui';
import { clock } from '../format';

interface Step { id: number; name: string; notes: string; length: number; isCue: boolean }

// Not every browser can hold the screen on. The set still plays without it.
const keepScreenOn = (on: boolean) => {
  (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => undefined);
};

/** Runs off the clock rather than counting ticks, which phones slow down when the screen is off. */
const useStopwatch = () => {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [before, setBefore] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (startedAt === null) return;
    const tick = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(tick);
  }, [startedAt]);

  const elapsed = before + (startedAt === null ? 0 : Math.max(0, now - startedAt));
  return {
    running: startedAt !== null,
    seconds: Math.floor(elapsed / 1000),
    start: () => { setNow(Date.now()); setStartedAt(Date.now()); },
    stop: () => {
      if (startedAt !== null) setBefore(before + Date.now() - startedAt);
      setStartedAt(null);
    },
    reset: () => { setStartedAt(null); setBefore(0); },
  };
};

const SetlistPlay: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [setlist, setSetlist] = useState<Setlist | null>(null);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [current, setCurrent] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const { running, seconds, start, stop, reset } = useStopwatch();
  const back = useBack(`/setlistEdit/${id}`);

  useIonViewWillEnter(() => {
    const load = async () => {
      const bits = await DatabaseService.getBits();
      const items = (await DatabaseService.getSetlistItems()).filter(item => item.setlistID === Number(id));
      setSteps(items.sort((a, b) => a.order - b.order).map(item => toStep(item, bits)));
      setSetlist(await DatabaseService.getSetlist(Number(id)));
    };
    load().catch(error => {
      console.error('Error fetching data:', error);
      setSteps(old => old ?? []);
    });
  }, [id]);

  // The browser drops the lock whenever the app is hidden, so ask again on return.
  useEffect(() => {
    if (!running) return;
    const hold = () => { if (document.visibilityState === 'visible') keepScreenOn(true); };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      document.removeEventListener('visibilitychange', hold);
      keepScreenOn(false);
    };
  }, [running]);

  useIonViewWillLeave(() => keepScreenOn(false));

  useEffect(() => { stageRef.current?.scrollTo?.(0, 0); }, [current, showAll]);

  const goal = (setlist?.goalLength ?? 0) * 60;
  const step = steps?.[current];
  const next = steps?.[current + 1];
  const fresh = !running && seconds === 0;

  const go = () => {
    if (!running) start();
    else if (next) setCurrent(current + 1);
    else stop();
  };

  const restart = () => {
    reset();
    setCurrent(0);
    setShowAll(false);
  };

  const size = (step?.name.length ?? 0) > 60 ? 'longest' : (step?.name.length ?? 0) > 24 ? 'long' : '';

  return (
    <IonPage className='playPage'>
      <div className='play'>
        <div className='clockRow'>
          <span className={`clock ${goal > 0 && seconds > goal ? 'over' : ''}`} role='timer'>{clock(seconds)}</span>
          <span className='goal'>{goal > 0 ? `of ${clock(goal)}` : ''}</span>
          {!running && !fresh && <button className='restart' onClick={restart}>Restart</button>}
          <button className='iconButton' aria-label={showAll ? 'Show the current bit' : 'Show the whole set'} aria-pressed={showAll} onClick={() => setShowAll(!showAll)}>
            <IonIcon icon={listOutline} aria-hidden='true' />
          </button>
          <button className='iconButton' aria-label='Leave Play' onClick={back}><IonIcon icon={close} aria-hidden='true' /></button>
        </div>
        <TimeBar lengths={steps?.map(({ length }) => length) ?? []} goal={goal} elapsed={seconds} current={current} />

        <main className='stage' ref={stageRef}>
          {steps?.length === 0 && <p>This set is empty. Add some bits to it first.</p>}
          {showAll ? (
            <ol className='rows'>
              {steps?.map((item, index) => (
                <li key={item.id}>
                  <button
                    className={`jump ${index === current ? 'current' : ''}`}
                    aria-current={index === current ? 'step' : undefined}
                    onClick={() => { setCurrent(index); setShowAll(false); }}
                  >
                    <span className={item.isCue ? 'cue' : 'name'}>{item.name}</span>
                    {item.length > 0 && <span className='time'>{clock(item.length)}</span>}
                  </button>
                </li>
              ))}
            </ol>
          ) : step && (
            <>
              <h1 className={`${size} ${step.isCue ? 'cueNow' : ''}`}>{step.name}</h1>
              {step.notes && <p>{step.notes}</p>}
            </>
          )}
        </main>

        {step && !showAll && (
          <div className='nextUp'>
            <small>{next ? 'Next' : 'Last one'}</small>
            <div>{next?.name ?? '\u00a0'}</div>
          </div>
        )}
        <div className='controls'>
          <button aria-label='Previous' disabled={current === 0} onClick={() => setCurrent(current - 1)}>
            <IonIcon icon={chevronBack} aria-hidden='true' />
          </button>
          <button aria-label={running ? 'Pause timer' : 'Start timer'} disabled={!step} onClick={running ? stop : start}>
            <IonIcon icon={running ? pause : play} aria-hidden='true' />
          </button>
          <button className='go' disabled={!step} onClick={go}>
            {!running ? (fresh ? 'Start' : 'Resume') : next ? 'Next' : 'Finish'}
            {running && next && <IonIcon icon={chevronForward} aria-hidden='true' />}
          </button>
        </div>
      </div>
    </IonPage>
  );
};

const toStep = (item: SetlistItem, bits: Bit[]): Step => {
  const bit = item.isPlaintext ? undefined : bits.find(({ id }) => id === item.bitID);
  return {
    id: item.id,
    name: item.isPlaintext ? item.plaintext : bit?.title || '(deleted bit)',
    notes: bit?.notes.trim() ?? '',
    length: bit?.length ?? 0,
    isCue: item.isPlaintext,
  };
};

export default SetlistPlay;
