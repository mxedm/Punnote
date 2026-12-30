import React from 'react';
import { IonContent, IonPage } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { remove } from './database';
import { useItem } from './useStored';
import { EditHead, GrowingText, PlayButton, StarPicker, TitleInput } from '../components/ui';
import { inputDate } from '../format';

const TYPES = ['Mic', 'Showcase', 'Regular', 'Drop In', 'Other'];

const ShowEdit: React.FC = () => {
  const { id, item: show, change, saveError, data } = useItem('shows');
  const history = useHistory();

  const setlists = data?.setlists ?? [];
  const setlist = setlists.find(other => other.id === show?.setlistID);

  return (
    <IonPage>
      <EditHead
        noun='Show'
        item={show}
        backTo='/showList'
        saveError={saveError}
        onArchive={archive => change({ archive })}
        deleteWarning='This cannot be undone.'
        onDelete={() => remove('shows', id)}
      />
      <IonContent>
        {show && (
          <div className='page'>
            <TitleInput value={show.title} onChange={title => change({ title })} />
            <label className='field'>
              <span>When</span>
              <input type='datetime-local' value={inputDate(show.showdate)} onChange={e => change({ showdate: e.target.value })} />
            </label>
            <label className='field'>
              <span>Venue</span>
              <input type='text' value={show.venue} onChange={e => change({ venue: e.target.value })} />
            </label>
            <label className='field'>
              <span>Setlist</span>
              <select value={show.setlistID} onChange={e => change({ setlistID: Number(e.target.value) })}>
                <option value={0}>None</option>
                {setlists.map(({ id: setlistId, title }) => <option key={setlistId} value={setlistId}>{title}</option>)}
              </select>
            </label>
            {setlist && (
              <PlayButton style={{ marginBottom: 20 }} onClick={() => history.push(`/setlistPlay/${setlist.id}?show=${id}`)} />
            )}
            <label className='field'>
              <span>Notes</span>
              <GrowingText value={show.notes} onChange={e => change({ notes: e.target.value })} />
            </label>
            <div className='pair'>
              <label className='field'>
                <span>Set length, minutes</span>
                <input type='number' inputMode='numeric' value={show.setlength || ''} placeholder='0' onChange={e => change({ setlength: Number(e.target.value) })} />
              </label>
              <label className='field'>
                <span>Pay</span>
                <input type='number' inputMode='decimal' step='any' value={show.compensation || ''} placeholder='0' onChange={e => change({ compensation: Number(e.target.value) })} />
              </label>
              <label className='field'>
                <span>Type</span>
                <select value={show.type} onChange={e => change({ type: e.target.value })}>
                  <option value=''>Not set</option>
                  {TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                </select>
              </label>
              <div className='field'>
                <span>How it went</span>
                <StarPicker rating={show.rating} onChange={rating => change({ rating })} />
              </div>
            </div>
            <label className='field'>
              <span>Link</span>
              <input type='url' value={show.mediaurl} onChange={e => change({ mediaurl: e.target.value })} />
            </label>
          </div>
        )}
      </IonContent>
    </IonPage>
  );
};

export default ShowEdit;
