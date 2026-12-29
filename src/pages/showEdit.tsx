import React, { useState } from 'react';
import { IonContent, IonIcon, IonPage, useIonViewWillEnter } from '@ionic/react';
import { play } from 'ionicons/icons';
import { useHistory, useParams } from 'react-router-dom';
import DatabaseService, { Setlist, Show } from './DatabaseService';
import { useAutosave } from './useAutosave';
import { ConfirmDelete, EditHead, GrowingText, historyLine, Menu, StarPicker, useBack } from '../components/ui';
import { inputDate } from '../format';

const TYPES = ['Mic', 'Showcase', 'Regular', 'Drop In', 'Other'];

const editable = ({
  title, venue, notes, showdate, setlength, compensation, mediaurl, type, setlistID, rating, archive
}: Show) => ({
  title, venue, notes, showdate: String(showdate), setlength, compensation, mediaurl, type, setlistID, rating, archive
});

const ShowEdit: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [show, setShow] = useState<Show | null>(null);
  const [values, setValues] = useState<ReturnType<typeof editable> | null>(null);
  const [setlists, setSetlists] = useState<Setlist[]>([]);
  const [menu, setMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const history = useHistory();
  const back = useBack('/showList');

  const { saveError, markLoaded } = useAutosave(values, async changed => {
    if (show && changed) {
      await DatabaseService.editShow({ ...show, ...changed, showdate: changed.showdate as unknown as Date });
    }
  });

  useIonViewWillEnter(() => {
    DatabaseService.getSetlists().then(setSetlists);
    DatabaseService.getShows().then(shows => {
      const found = shows.find(({ id: showId }) => showId === Number(id));
      if (!found) return;
      markLoaded(editable(found));
      setShow(found);
      setValues(editable(found));
    });
  }, [id]);

  const change = (part: Partial<NonNullable<typeof values>>) => setValues(old => old && { ...old, ...part });

  const remove = async () => {
    await DatabaseService.removeShow(Number(id));
    back();
  };

  const setlist = setlists.find(({ id: setlistId }) => setlistId === values?.setlistID);

  return (
    <IonPage>
      <EditHead title={values?.archive ? 'Show, archived' : 'Show'} backTo='/showList' saveError={saveError} onMore={() => setMenu(true)} />
      <IonContent>
        {show && values && (
          <div className='page'>
            <GrowingText className='titleInput' aria-label='Title' placeholder='Title' value={values.title} onChange={e => change({ title: e.target.value })} />
            <label className='field'>
              <span>When</span>
              <input type='datetime-local' value={inputDate(values.showdate)} onChange={e => change({ showdate: e.target.value })} />
            </label>
            <label className='field'>
              <span>Venue</span>
              <input type='text' value={values.venue} onChange={e => change({ venue: e.target.value })} />
            </label>
            <label className='field'>
              <span>Setlist</span>
              <select value={values.setlistID} onChange={e => change({ setlistID: Number(e.target.value) })}>
                <option value={0}>None</option>
                {setlists.map(({ id: setlistId, title }) => <option key={setlistId} value={setlistId}>{title}</option>)}
              </select>
            </label>
            {setlist && (
              <button className='big' style={{ marginBottom: 20 }} onClick={() => history.push(`/setlistPlay/${setlist.id}?show=${id}`)}>
                <IonIcon icon={play} aria-hidden='true' />Play set
              </button>
            )}
            <label className='field'>
              <span>Notes</span>
              <GrowingText value={values.notes} onChange={e => change({ notes: e.target.value })} />
            </label>
            <div className='pair'>
              <label className='field'>
                <span>Set length, minutes</span>
                <input type='number' inputMode='numeric' value={values.setlength || ''} placeholder='0' onChange={e => change({ setlength: Number(e.target.value) })} />
              </label>
              <label className='field'>
                <span>Pay</span>
                <input type='number' inputMode='decimal' step='any' value={values.compensation || ''} placeholder='0' onChange={e => change({ compensation: Number(e.target.value) })} />
              </label>
              <label className='field'>
                <span>Type</span>
                <select value={values.type} onChange={e => change({ type: e.target.value })}>
                  <option value=''>Not set</option>
                  {TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                </select>
              </label>
              <div className='field'>
                <span>How it went</span>
                <StarPicker rating={values.rating} onChange={rating => change({ rating })} />
              </div>
            </div>
            <label className='field'>
              <span>Link</span>
              <input type='url' value={values.mediaurl} onChange={e => change({ mediaurl: e.target.value })} />
            </label>
          </div>
        )}
      </IonContent>
      {show && values && (
        <Menu
          isOpen={menu}
          onClose={() => setMenu(false)}
          header={values.title || 'Untitled'}
          detail={historyLine(show)}
          items={[
            { text: values.archive ? 'Move back to the main list' : 'Archive, hide from the main list', onPick: () => change({ archive: !values.archive }) },
            { text: 'Delete', danger: true, onPick: () => setDeleting(true) },
          ]}
        />
      )}
      <ConfirmDelete isOpen={deleting} onClose={() => setDeleting(false)} noun='show' message='This cannot be undone.' onDelete={remove} />
    </IonPage>
  );
};

export default ShowEdit;
