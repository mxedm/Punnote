import { useEffect, useRef, useState } from 'react';
import { useIonViewWillLeave } from '@ionic/react';
import { addMark, announce, Mark, Recording, savePiece } from './recordings';

export type About = Pick<Recording, 'title' | 'bitID'>;

/** The most that can be lost if the phone closes the app. */
const PIECE = 5000;

// Phone calls need these; they would treat a room laughing as noise.
const SOUND = { echoCancellation: false, noiseSuppression: false, autoGainControl: true };

// WebM first: iOS 26 cut the end off MP4 recordings (https://bugs.webkit.org/show_bug.cgi?id=299164).
const pickType = () => ['audio/webm;codecs=opus', 'audio/mp4'].find(type =>
  MediaRecorder.isTypeSupported(type) && new Audio().canPlayType(type) !== '');

const problemWith = (error: unknown, started: boolean): string => {
  const name = (error as { name?: string } | null)?.name;
  if (name === 'NotAllowedError') return 'Punnote is not allowed to use the microphone. Allow it in the browser’s settings for this site.';
  if (name === 'NotFoundError') return 'No microphone was found.';
  if (name === 'QuotaExceededError') return 'Recording stopped, because the phone is out of space. Everything up to then is saved.';
  return started ? 'Recording stopped working. Anything already recorded is saved.' : 'Recording could not start. Close other apps that use the microphone, and try again.';
};

/**
 * Records until stopped. If the phone takes the microphone away, for a call or another app, what was
 * recorded so far is kept, and a new recording begins when the microphone comes back.
 */
const record = (about: About, report: (since: number | null, problem?: string) => void) => {
  let wanted = true;
  let stream: MediaStream | undefined;
  let part: { recorder: MediaRecorder; recording: Recording } | undefined;
  let opening = false;
  let failed = false;
  let saved: Promise<unknown> = Promise.resolve();

  const endPart = () => {
    if (part?.recorder.state === 'recording') part.recorder.stop();
  };

  const letGo = () => {
    endPart();
    stream?.getTracks().forEach(track => { track.onmute = track.onunmute = track.onended = null; track.stop(); });
    stream = undefined;
    document.removeEventListener('visibilitychange', reopen);
  };

  const fail = (error: unknown) => {
    if (failed) return;
    failed = true;
    console.error('Recording failed:', error);
    wanted = false;
    letGo();
    report(null, problemWith(error, part !== undefined));
  };

  const beginPart = () => {
    if (!wanted || !stream || part?.recorder.state === 'recording') return;
    const recorder = new MediaRecorder(stream, { mimeType: pickType(), audioBitsPerSecond: 64000 });
    const id = Date.now();
    const recording: Recording = { ...about, id, type: recorder.mimeType, seconds: 0, bytes: 0, marks: [] };
    let pieces = 0;
    recorder.ondataavailable = ({ data }) => {
      if (data.size === 0) return;
      recording.seconds = (Date.now() - id) / 1000;
      recording.bytes += data.size;
      const soFar = { ...recording };
      const index = pieces++;
      saved = saved.then(async () => savePiece(soFar, index, await data.arrayBuffer())).catch(fail);
    };
    recorder.onstop = () => { saved.then(announce); };
    recorder.onerror = event => fail((event as Event & { error?: unknown }).error);
    recorder.start(PIECE);
    part = { recorder, recording };
    report(id);
  };

  const interrupted = () => {
    endPart();
    if (wanted) report(null, 'Recording is interrupted. It carries on when the microphone is free.');
  };

  const openMic = async () => {
    opening = true;
    try {
      const opened = await navigator.mediaDevices.getUserMedia({ audio: SOUND });
      stream = opened;
      if (!wanted) return letGo();
      const [track] = opened.getAudioTracks();
      track.onmute = interrupted;
      track.onunmute = beginPart;
      track.onended = () => { interrupted(); stream = undefined; reopen(); };
      beginPart();
    } catch (error) {
      if (wanted) fail(error);
    } finally {
      opening = false;
    }
  };

  // Phones only hand over the microphone while the app is on screen.
  const reopen = () => {
    if (wanted && !stream && !opening && document.visibilityState === 'visible') openMic();
  };

  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices) {
    report(null, 'This browser cannot record.');
    wanted = false;
  } else {
    openMic();
    document.addEventListener('visibilitychange', reopen);
  }

  return {
    mark: (mark: Omit<Mark, 'at'>) => {
      if (part) part.recording.marks = addMark(part.recording.marks, { ...mark, at: (Date.now() - part.recording.id) / 1000 });
    },
    stop: () => {
      if (wanted) report(null);
      wanted = false;
      letGo();
    },
  };
};

/** Recording for one page. Leaving the page ends and keeps the recording. */
export const useRecorder = () => {
  /** When the recording began, or null while nothing is being recorded. */
  const [since, setSince] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const [used, setUsed] = useState(false);
  const session = useRef<ReturnType<typeof record>>();

  const stop = () => {
    session.current?.stop();
    session.current = undefined;
  };
  useIonViewWillLeave(stop);
  useEffect(() => stop, []);

  return {
    since,
    problem,
    /** Whether anything has been recorded since the page was opened. */
    used,
    stop,
    start: (about: About) => {
      stop();
      session.current = record(about, (at, trouble = '') => {
        setSince(at);
        if (at !== null) setUsed(true);
        setProblem(trouble);
      });
    },
    mark: (mark: Omit<Mark, 'at'>) => session.current?.mark(mark),
  };
};

export type Recorder = ReturnType<typeof useRecorder>;
