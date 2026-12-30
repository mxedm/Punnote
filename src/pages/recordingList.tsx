import React, { useEffect, useState } from 'react';
import { IonContent, IonPage, useIonViewWillEnter } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { changes, listRecordings, Recording } from './recordings';
import { Length, ListHead, Row } from '../components/ui';
import { dateAndTime, plural, sum } from '../format';

/** Every recording, latest first. Null until they are read. */
export const useRecordings = () => {
  const [recordings, setRecordings] = useState<Recording[] | null>(null);
  const load = () => {
    listRecordings().then(setRecordings, error => {
      console.error('Reading the recordings failed:', error);
      setRecordings([]);
    });
  };
  useIonViewWillEnter(load);
  useEffect(() => {
    changes.addEventListener('change', load);
    return () => changes.removeEventListener('change', load);
  }, []);
  return recordings;
};

export const RecordingRows: React.FC<{ recordings: Recording[]; titled?: boolean }> = ({ recordings, titled }) => {
  const history = useHistory();
  return (
    <ul className='rows'>
      {recordings.map(({ id, title, seconds }) => {
        const when = dateAndTime(new Date(id));
        return (
          <Row key={id} name={titled ? title : when} time={<Length seconds={seconds} />} onClick={() => history.push(`/recording/${id}`)}>
            {titled && <span className='preview'>{when}</span>}
          </Row>
        );
      })}
    </ul>
  );
};

const RecordingList: React.FC = () => {
  const recordings = useRecordings();
  const group = (title: string, list: Recording[]) => list.length > 0 && (
    <section>
      <h2 className='group'>{title}</h2>
      <RecordingRows recordings={list} titled />
    </section>
  );
  const megabytes = sum(recordings?.map(({ bytes }) => bytes) ?? []) / 1e6;

  return (
    <IonPage>
      <ListHead title='Recordings' />
      <IonContent>
        <div className='page'>
          {recordings?.length === 0 && (
            <p className='empty'>Nothing recorded yet. Record a set from Play, or a voice note on any bit.</p>
          )}
          {group('Sets', recordings?.filter(({ bitID }) => bitID === undefined) ?? [])}
          {group('Voice notes', recordings?.filter(({ bitID }) => bitID !== undefined) ?? [])}
          {recordings && recordings.length > 0 && (
            <p className='empty'>
              {plural(recordings.length, 'recording')}, {megabytes.toFixed(1)} MB. They are only on this device, and not in
              your backup. Open one to save a copy.
            </p>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default RecordingList;
