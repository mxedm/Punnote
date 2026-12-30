import React, { useEffect, useRef, useState } from 'react';
import { IonContent, IonIcon, IonPage, useIonViewWillEnter, useIonViewWillLeave } from '@ionic/react';
import { pause, play } from 'ionicons/icons';
import { useParams } from 'react-router-dom';
import { saveAs } from 'file-saver';
import { deleteRecording, fileNameOf, loadRecording, Recording } from './recordings';
import { EditHead } from '../components/ui';
import { clock, dateAndTime, titleOf } from '../format';

const RecordingPlay: React.FC = () => {
  const id = Number(useParams<{ id: string }>().id);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string>();
  const [problem, setProblem] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);

  useIonViewWillEnter(() => {
    setProblem(null);
    loadRecording(id).then(
      found => {
        setRecording(found && found.recording);
        setFile(found && new File([found.sound], fileNameOf(found.recording), { type: found.sound.type }));
        if (!found) setProblem('This recording is no longer on this device.');
      },
      error => {
        console.error('Opening the recording failed:', error);
        setProblem('This recording could not be opened.');
      }
    );
  }, [id]);
  useIonViewWillLeave(() => audio.current?.pause());

  useEffect(() => {
    if (!file) return;
    const made = URL.createObjectURL(file);
    setUrl(made);
    setAt(0);
    return () => URL.revokeObjectURL(made);
  }, [file]);

  const start = () => {
    audio.current?.play().catch(error => {
      console.error('Playing failed:', error);
      setProblem('This recording could not be played.');
    });
  };
  const goTo = (seconds: number) => {
    if (audio.current) audio.current.currentTime = seconds;
    setAt(seconds);
  };

  const share = () => {
    // Backing out of the share sheet is reported as an error too.
    if (file) navigator.share({ files: [file] }).catch(() => undefined);
  };

  const marks = recording?.marks ?? [];
  const current = marks.filter(mark => mark.at <= at).length - 1;

  return (
    <IonPage>
      <EditHead
        noun='Recording'
        item={recording}
        backTo='/recordingList'
        saveError={problem}
        deleteWarning='This cannot be undone.'
        onDelete={() => deleteRecording(id)}
      />
      <IonContent>
        {recording && file && (
          <div className='page'>
            <h1 className='titleInput'>{titleOf(recording)}</h1>
            <p className='empty'>{dateAndTime(new Date(id))}</p>
            <audio
              ref={audio}
              src={url}
              onTimeUpdate={e => setAt(e.currentTarget.currentTime)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={() => setProblem('This recording could not be played.')}
            />
            <input
              className='scrubber'
              type='range'
              aria-label='Position'
              aria-valuetext={clock(at)}
              min={0}
              max={recording.seconds}
              step='any'
              value={Math.min(at, recording.seconds)}
              onChange={e => goTo(Number(e.target.value))}
            />
            <div className='rowLine'><span>{clock(at)}</span><span>{clock(recording.seconds)}</span></div>
            <button className='big' onClick={() => (playing ? audio.current?.pause() : start())}>
              <IonIcon icon={playing ? pause : play} aria-hidden='true' />{playing ? 'Pause' : 'Play'}
            </button>
            {marks.length > 0 && (
              <ol className='rows marks'>
                {marks.map((mark, index) => (
                  <li key={mark.at}>
                    <button
                      className={`row ${index === current ? 'current' : ''}`}
                      aria-current={index === current ? 'true' : undefined}
                      onClick={() => { goTo(mark.at); start(); }}
                    >
                      <span className='rowLine'><span className='name'>{mark.name}</span><span className='time'>{clock(mark.at)}</span></span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <div className='pair'>
              <button className='quiet' onClick={() => saveAs(file, file.name)}>Save a copy</button>
              {navigator.canShare?.({ files: [file] }) && <button className='quiet' onClick={share}>Share</button>}
            </div>
          </div>
        )}
      </IonContent>
    </IonPage>
  );
};

export default RecordingPlay;
