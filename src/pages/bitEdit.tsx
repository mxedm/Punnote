import React, { useState } from 'react';
import { IonContent, IonIcon, IonPage } from '@ionic/react';
import { add } from 'ionicons/icons';
import { remove } from './database';
import { useItem } from './useStored';
import { outingsOf } from './history';
import { RecordingRows, useRecordings } from './recordingList';
import { useRecorder } from './recorder';
import { useScreenOn } from './useScreenOn';
import { allTags, readTags } from './tags';
import { clock, shortDate, titleOf } from '../format';
import { AskText, EditHead, GrowingText, RecordButton, StarPicker, TagChips, TitleInput } from '../components/ui';

const STARTER_TAGS = ['clean', 'crowd work', 'new'];

const BitEdit: React.FC = () => {
  const { id, item: bit, change, saveError, data } = useItem('bits');
  const [addingTag, setAddingTag] = useState(false);
  const voiceNotes = useRecordings()?.filter(({ bitID }) => bitID === id) ?? [];
  const recorder = useRecorder();
  useScreenOn(recorder.since !== null);

  const outings = data ? outingsOf(id, data) : [];
  const knownTags = allTags(data?.bits ?? []);
  const tags = bit?.tags ?? [];
  const tagChoices = readTags([...tags, ...(knownTags.length ? knownTags : STARTER_TAGS)]);
  const addTag = (tag: string) => {
    // Reuse the spelling already in use, so "Clean" and "clean" stay one tag.
    const known = tagChoices.find(other => other.toLowerCase() === readTags(tag)[0]?.toLowerCase());
    change({ tags: readTags([...tags, ...(known ? [known] : readTags(tag))]) });
  };

  const minutes = Math.floor((bit?.length ?? 0) / 60);
  const seconds = (bit?.length ?? 0) % 60;
  const setLength = (min: number, sec: number) => change({ length: Math.max(0, Math.round(min * 60 + sec) || 0) });

  return (
    <IonPage>
      <EditHead
        noun='Bit'
        item={bit}
        backTo='/bitList'
        saveError={saveError}
        onArchive={archive => change({ archive })}
        deleteWarning='It will also be removed from any setlists. This cannot be undone. Its voice notes stay under Recordings.'
        onDelete={() => remove('bits', id)}
      />
      <IonContent>
        {bit && (
          <div className='page'>
            <TitleInput value={bit.title} onChange={title => change({ title })} />
            <label className='field'>
              <span>The bit</span>
              <GrowingText placeholder='Write it here' style={{ minHeight: '7.5em' }} value={bit.content} onChange={e => change({ content: e.target.value })} />
            </label>
            <label className='field'>
              <span>Notes, shown in Play</span>
              <GrowingText placeholder='Act-outs, tags, reminders' value={bit.notes} onChange={e => change({ notes: e.target.value })} />
            </label>
            <div className='field'>
              <span>Voice notes</span>
              <RecordButton recorder={recorder} about={{ title: titleOf(bit), bitID: id }}>Record a note</RecordButton>
              <RecordingRows recordings={voiceNotes} />
            </div>
            <div className='pair'>
              <div className='field' role='group' aria-label='Length'>
                <span>Length</span>
                <div className='lengthInputs'>
                  <input type='number' inputMode='numeric' min='0' aria-label='Minutes' value={String(minutes)} onFocus={e => e.target.select()} onChange={e => setLength(Number(e.target.value), seconds)} />
                  min
                  <input type='number' inputMode='numeric' min='0' aria-label='Seconds' value={String(seconds)} onFocus={e => e.target.select()} onChange={e => setLength(minutes, Number(e.target.value))} />
                  sec
                </div>
              </div>
              <div className='field'>
                <span>Rating</span>
                <StarPicker rating={bit.rating} onChange={rating => change({ rating })} />
              </div>
            </div>
            <div className='field' role='group' aria-label='Tags'>
              <span>Tags</span>
              <div className='chips'>
                <TagChips tags={tagChoices} picked={tags} onChange={picked => change({ tags: picked })} />
                <button onClick={() => setAddingTag(true)}><IonIcon icon={add} aria-hidden='true' />Tag</button>
              </div>
            </div>
            <div className='field'>
              <span>Where you've done it</span>
              {outings.length === 0 && <p className='empty'>Nowhere yet. Past shows with this bit in their setlist appear here.</p>}
              <ul className='outings'>
                {outings.map(outing => (
                  <li key={outing.key}>
                    <span className='outingDate'>{shortDate(outing.date)}</span>
                    <span>{outing.practice ? 'Practice' : [outing.title, outing.venue].filter(Boolean).join(', ')}</span>
                    {outing.seconds !== null && <span className='time'>{clock(outing.seconds)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </IonContent>
      <AskText isOpen={addingTag} header='New tag' placeholder='political' onClose={() => setAddingTag(false)} onSubmit={addTag} />
    </IonPage>
  );
};

export default BitEdit;
