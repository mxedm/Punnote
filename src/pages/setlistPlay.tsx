import React, { useEffect, useRef, useState } from 'react';
import { IonIcon, IonPage, useIonViewWillEnter, useIonViewWillLeave } from '@ionic/react';
import { chevronBack, chevronForward, close, listOutline, pause, play } from 'ionicons/icons';
import { useLocation, useParams } from 'react-router-dom';
import { KeepAwake } from '@capacitor-community/keep-awake';
import DatabaseService, { Bit, Setlist, SetlistItem, Show } from './DatabaseService';
import StorageService from './StorageService';
import { elapsed, moveTo, newRun, resume, Run, secondsOn, SKIPPED_UNDER, start, stop } from './run';
import { TimeBar, useBack } from '../components/ui';
import { clock, readDate } from '../format';

interface Step { id: number; name: string; notes: string; length: number; bitID?: number; isCue: boolean }

// Not every browser can hold the screen on. The set still plays without it.
const keepScreenOn = (on: boolean) => {
  (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => undefined);
};

const draftKey = (id: string) => `playDraft-${id}`;

const HALF_DAY = 12 * 60 * 60 * 1000;

const SetlistPlay: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { search } = useLocation();
  const [setlist, setSetlist] = useState<Setlist | null>(null);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [shows, setShows] = useState<Show[]>([]);
  const [showID, setShowID] = useState(0);
  const [updateLengths, setUpdateLengths] = useState(true);
  const [run, setRunState] = useState<Run | null>(null);
  const [now, setNow] = useState(Date.now());
  const [showAll, setShowAll] = useState(false);
  const [finished, setFinished] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const back = useBack(`/setlistEdit/${id}`);

  // Kept on the device as well, because phones close pages that sit behind a locked screen.
  const setRun = (next: Run) => {
    setRunState(next);
    setNow(Date.now());
    StorageService.setObject(draftKey(id), next).catch(() => undefined);
  };
  const clearDraft = () => localStorage.removeItem(draftKey(id));

  useIonViewWillEnter(() => {
    const load = async () => {
      const { bits, setlistItems, shows: allShows } = await DatabaseService.getAllData();
      const loaded = setlistItems
        .filter(item => item.setlistID === Number(id))
        .sort((a, b) => a.order - b.order)
        .map(item => toStep(item, bits));
      const saved = await StorageService.getObject<Run>(draftKey(id)).catch(() => null);
      const restored = saved && resume(saved, loaded.map(step => step.id), Date.now());
      setRunState(restored || newRun(loaded[0]?.id ?? 0));
      setNow(Date.now());
      setSteps(loaded);

      // Opened from a show, or on the day of one that uses this set.
      const playable = allShows.filter(show => !show.archive || show.setlistID === Number(id));
      const timeTo = (show: Show) => Math.abs((readDate(show.showdate)?.getTime() ?? 0) - Date.now());
      const tonight = playable
        .filter(show => show.setlistID === Number(id) && timeTo(show) < HALF_DAY)
        .sort((a, b) => timeTo(a) - timeTo(b))[0];
      const asked = Number(new URLSearchParams(search).get('show'));
      setShows(playable.sort((a, b) => timeTo(a) - timeTo(b)));
      setShowID(playable.find(show => show.id === asked && timeTo(show) < HALF_DAY)?.id ?? tonight?.id ?? 0);
      setSetlist(await DatabaseService.getSetlist(Number(id)));
    };
    load().catch(error => {
      console.error('Error fetching data:', error);
      setSteps(old => old ?? []);
    });
  }, [id]);

  const running = run !== null && run.startedAt !== null;

  // The time is read from the clock, not counted in ticks, which phones slow down in the background.
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(tick);
  }, [running]);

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

  useEffect(() => { stageRef.current?.scrollTo?.(0, 0); }, [run?.current, showAll, finished]);

  const goal = (setlist?.goalLength ?? 0) * 60;
  const current = Math.max(0, steps?.findIndex(({ id: stepId }) => stepId === run?.current) ?? 0);
  const step = steps?.[current];
  const next = steps?.[current + 1];
  const seconds = run ? Math.floor(elapsed(run, now) / 1000) : 0;
  const fresh = !running && seconds === 0;

  const jumpTo = (target: Step) => { if (run) setRun(moveTo(run, target.id, Date.now())); };

  const pauseClock = () => { if (run) setRun(stop(run, Date.now())); };

  const finish = () => {
    if (!run) return;
    const at = Date.now();
    setRun(stop(moveTo(run, run.current, at), at));
    setShowAll(false);
    setFinished(true);
  };

  const go = () => {
    if (!run) return;
    if (!running) setRun(start(run, Date.now()));
    else if (next) jumpTo(next);
    else finish();
  };

  const restart = () => {
    clearDraft();
    setRunState(newRun(steps?.[0]?.id ?? 0));
    setShowAll(false);
    setFinished(false);
  };

  const leave = () => {
    clearDraft();
    back();
  };

  // Performers often walk off without tapping Finish, so closing offers to keep the times too.
  const closePlay = () => {
    const timed = run && steps?.some(({ id: stepId, bitID }) =>
      bitID && secondsOn(moveTo(run, run.current, Date.now()), stepId) >= SKIPPED_UNDER);
    if (timed) finish();
    else leave();
  };

  const performed = steps?.flatMap(({ id: stepId, bitID, name, length }) => {
    const took = run ? secondsOn(run, stepId) : 0;
    return bitID ? [{ stepId, bitID, name, length, took, skipped: took < SKIPPED_UNDER }] : [];
  }) ?? [];

  const save = async () => {
    const show = shows.find(({ id: other }) => other === showID);
    const date = new Date().toISOString();
    try {
      await DatabaseService.addPlays(
        performed.filter(({ skipped }) => !skipped).map(({ bitID, took }) => ({
          bitID, setlistID: Number(id), showID: show?.id ?? 0, title: show?.title ?? '', venue: show?.venue ?? '', date, seconds: took,
        })),
        updateLengths
      );
      leave();
    } catch (error) {
      console.error('Saving the times failed:', error);
      setSaveFailed(true);
    }
  };

  const showLabel = (show: Show) =>
    [show.title, readDate(show.showdate)?.toLocaleDateString([], { month: 'short', day: 'numeric' })].filter(Boolean).join(', ');

  const size = (step?.name.length ?? 0) > 60 ? 'longest' : (step?.name.length ?? 0) > 24 ? 'long' : '';

  if (finished) {
    return (
      <IonPage className='playPage'>
        <div className='play'>
          <div className='clockRow'>
            <span className={`clock ${goal > 0 && seconds > goal ? 'over' : ''}`}>{clock(seconds)}</span>
            <span className='goal'>{goal > 0 ? `of ${clock(goal)}` : ''}</span>
            <button className='restart' onClick={leave}>Discard</button>
          </div>
          <main className='stage summary' ref={stageRef}>
            <h1>How long it really ran</h1>
            <ul className='rows'>
              {performed.map(({ stepId, name, length, took, skipped }) => (
                <li key={stepId}>
                  <span className='name'>{name}</span>
                  <span className='planned'>{length > 0 ? `was ${clock(length)}` : ''}</span>
                  <span className={`time ${skipped ? 'none' : ''}`}>{skipped ? 'Skipped' : clock(took)}</span>
                </li>
              ))}
            </ul>
            <label>
              Played at
              <select value={showID} onChange={e => setShowID(Number(e.target.value))}>
                <option value={0}>Practice, no show</option>
                {shows.map(show => <option key={show.id} value={show.id}>{showLabel(show)}</option>)}
              </select>
            </label>
            <label>
              <input type='checkbox' checked={updateLengths} onChange={e => setUpdateLengths(e.target.checked)} />
              Use these times as the bits' lengths
            </label>
            {saveFailed && <p role='alert'>The times could not be saved. They are still here, so you can try again.</p>}
          </main>
          <div className='controls two'>
            <button onClick={() => setFinished(false)}>Back to set</button>
            <button className='go' onClick={save}>Save times</button>
          </div>
        </div>
      </IonPage>
    );
  }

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
          <button className='iconButton' aria-label='Leave Play' onClick={closePlay}><IonIcon icon={close} aria-hidden='true' /></button>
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
                    onClick={() => { jumpTo(item); setShowAll(false); }}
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
          <button aria-label='Previous' disabled={current === 0} onClick={() => steps && jumpTo(steps[current - 1])}>
            <IonIcon icon={chevronBack} aria-hidden='true' />
          </button>
          <button aria-label={running ? 'Pause timer' : 'Start timer'} disabled={!step} onClick={running ? pauseClock : go}>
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
    bitID: bit?.id,
    isCue: item.isPlaintext,
  };
};

export default SetlistPlay;
