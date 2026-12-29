import React, { useState } from 'react';
import { IonContent, IonIcon, IonPage, useIonViewWillEnter } from '@ionic/react';
import { add } from 'ionicons/icons';
import { useParams } from 'react-router-dom';
import DatabaseService, { Bit } from './DatabaseService';
import { useAutosave } from './useAutosave';
import { Outing, outingsOf } from './history';
import { allTags, readTags } from './tags';
import { clock } from '../format';
import { AskText, ConfirmDelete, EditHead, GrowingText, historyLine, Menu, StarPicker, useBack } from '../components/ui';

const editable = ({ title, content, notes, length, rating, tags, archive }: Bit) =>
  ({ title, content, notes, length, rating, tags, archive });

const STARTER_TAGS = ['clean', 'crowd work', 'new'];

const BitEdit: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [bit, setBit] = useState<Bit | null>(null);
  const [values, setValues] = useState<ReturnType<typeof editable> | null>(null);
  const [knownTags, setKnownTags] = useState<string[]>([]);
  const [outings, setOutings] = useState<Outing[]>([]);
  const [addingTag, setAddingTag] = useState(false);
  const [menu, setMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const back = useBack('/bitList');

  const { saveError, markLoaded } = useAutosave(values, async changed => {
    if (bit && changed) await DatabaseService.editBit({ ...bit, ...changed });
  });

  // On every visit, because Play can change a bit's length while this page waits in its tab.
  useIonViewWillEnter(() => {
    DatabaseService.getAllData().then(data => {
      const found = data.bits.find(other => other.id === Number(id));
      if (!found) return;
      setKnownTags(allTags(data.bits));
      setOutings(outingsOf(found.id, data));
      markLoaded(editable(found));
      setBit(found);
      setValues(editable(found));
    });
  }, [id]);

  const change = (part: Partial<NonNullable<typeof values>>) => setValues(old => old && { ...old, ...part });

  const remove = async () => {
    await DatabaseService.removeBit(Number(id));
    back();
  };

  const tagChoices = values ? readTags([...values.tags, ...(knownTags.length ? knownTags : STARTER_TAGS)]) : [];
  const toggleTag = (tag: string) => change({
    tags: values!.tags.includes(tag) ? values!.tags.filter(other => other !== tag) : readTags([...values!.tags, tag]),
  });
  const addTag = (tag: string) => {
    // Reuse the spelling already in use, so "Clean" and "clean" stay one tag.
    const known = tagChoices.find(other => other.toLowerCase() === readTags(tag)[0]?.toLowerCase());
    change({ tags: readTags([...values!.tags, ...(known ? [known] : readTags(tag))]) });
  };

  const minutes = Math.floor((values?.length ?? 0) / 60);
  const seconds = (values?.length ?? 0) % 60;
  const setLength = (min: number, sec: number) => change({ length: Math.max(0, Math.round(min * 60 + sec) || 0) });

  return (
    <IonPage>
      <EditHead title={values?.archive ? 'Bit, archived' : 'Bit'} backTo='/bitList' saveError={saveError} onMore={() => setMenu(true)} />
      <IonContent>
        {bit && values && (
          <div className='page'>
            <GrowingText className='titleInput' aria-label='Title' placeholder='Title' value={values.title} onChange={e => change({ title: e.target.value })} />
            <label className='field'>
              <span>The bit</span>
              <GrowingText placeholder='Write it here' style={{ minHeight: '7.5em' }} value={values.content} onChange={e => change({ content: e.target.value })} />
            </label>
            <label className='field'>
              <span>Notes, shown in Play</span>
              <GrowingText placeholder='Act-outs, tags, reminders' value={values.notes} onChange={e => change({ notes: e.target.value })} />
            </label>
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
                <StarPicker rating={values.rating} onChange={rating => change({ rating })} />
              </div>
            </div>
            <div className='field' role='group' aria-label='Tags'>
              <span>Tags</span>
              <div className='chips'>
                {tagChoices.map(tag => (
                  <button key={tag} className={values.tags.includes(tag) ? 'on' : ''} aria-pressed={values.tags.includes(tag)} onClick={() => toggleTag(tag)}>{tag}</button>
                ))}
                <button onClick={() => setAddingTag(true)}><IonIcon icon={add} aria-hidden='true' />Tag</button>
              </div>
            </div>
            <div className='field'>
              <span>Where you've done it</span>
              {outings.length === 0 && <p className='empty'>Nowhere yet. Past shows with this bit in their setlist appear here.</p>}
              <ul className='outings'>
                {outings.map(outing => (
                  <li key={outing.key}>
                    <span className='outingDate'>{outing.date.toLocaleDateString([], { dateStyle: 'medium' })}</span>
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
      {bit && values && (
        <Menu
          isOpen={menu}
          onClose={() => setMenu(false)}
          header={values.title || 'Untitled'}
          detail={historyLine(bit)}
          items={[
            { text: values.archive ? 'Move back to the main list' : 'Archive, hide from the main list', onPick: () => change({ archive: !values.archive }) },
            { text: 'Delete', danger: true, onPick: () => setDeleting(true) },
          ]}
        />
      )}
      <ConfirmDelete
        isOpen={deleting}
        onClose={() => setDeleting(false)}
        noun='bit'
        message='It will also be removed from any setlists. This cannot be undone.'
        onDelete={remove}
      />
    </IonPage>
  );
};

export default BitEdit;
