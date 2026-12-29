import React, { useState } from 'react';
import {
  IonContent, IonIcon, IonModal, IonPage, IonReorder, IonReorderGroup, ItemReorderEventDetail, useIonViewWillEnter
} from '@ionic/react';
import { add, close, play, reorderTwoOutline } from 'ionicons/icons';
import { useHistory, useParams } from 'react-router-dom';
import DatabaseService, { Setlist, SetlistItem } from './DatabaseService';
import type { BackupData } from './backup';
import { useAutosave } from './useAutosave';
import { AskText, ConfirmDelete, EditHead, GrowingText, historyLine, Menu, SearchBox, TagFilter, TimeBar, useBack } from '../components/ui';
import { lastAt, outingsOf } from './history';
import { allTags, hasTags } from './tags';
import { clock, plural, readDate } from '../format';

const SetlistEdit: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const setlistID = Number(id);
  const history = useHistory();
  const back = useBack('/setlistList');
  const [setlist, setSetlist] = useState<Setlist | null>(null);
  const [items, setItems] = useState<SetlistItem[]>([]);
  const [data, setData] = useState<BackupData>({ bits: [], setlists: [], setlistItems: [], shows: [], plays: [] });
  const [title, setTitle] = useState('');
  const [goalLength, setGoalLength] = useState(0);
  const [adding, setAdding] = useState<'bit' | 'reminder' | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<SetlistItem | null>(null);
  const [menu, setMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { saveError, markLoaded } = useAutosave({ title, goalLength }, async values => {
    if (setlist) await DatabaseService.editSetlist({ ...setlist, ...values });
  });

  const fetchItems = async () => {
    const all = await DatabaseService.getSetlistItems();
    setItems(all.filter(item => item.setlistID === setlistID).sort((a, b) => a.order - b.order));
  };

  useIonViewWillEnter(() => {
    DatabaseService.getAllData().then(setData);
    fetchItems();
    DatabaseService.getSetlist(setlistID).then(found => {
      markLoaded({ title: found.title, goalLength: found.goalLength || 0 });
      setSetlist(found);
      setTitle(found.title);
      setGoalLength(found.goalLength || 0);
    }).catch(() => setSetlist(null));
  }, [setlistID]);

  const saveOrder = async (ordered: SetlistItem[]) => {
    const numbered = ordered.map((item, index) => ({ ...item, order: index + 1 }));
    setItems(numbered);
    for (const item of numbered) await DatabaseService.updateSetlistItemOrder(item.id, item.order);
  };

  const handleReorder = (event: CustomEvent<ItemReorderEventDetail>) => {
    const reordered = [...items];
    reordered.splice(event.detail.to, 0, ...reordered.splice(event.detail.from, 1));
    event.detail.complete(false); // React puts the rows in their new places
    saveOrder(reordered);
  };

  const addItem = async (item: Pick<SetlistItem, 'bitID' | 'plaintext' | 'isPlaintext'>) => {
    const order = items.reduce((max, other) => Math.max(max, other.order), 0) + 1;
    await DatabaseService.addSetlistItem({ id: 0, setlistID, order, ...item });
    await fetchItems();
  };

  const removeItem = async (item: SetlistItem) => {
    await DatabaseService.removeSetlistItem(item.id);
    await saveOrder(items.filter(other => other.id !== item.id));
  };

  const removeSetlist = async () => {
    await DatabaseService.removeSetlist(setlistID);
    back();
  };

  const copySetlist = async () => {
    const copyId = await DatabaseService.copySetlist(setlistID);
    history.push(`/setlistEdit/${copyId}`);
  };

  const { bits, shows } = data;

  // Rooms this set is headed for, so bits they have already heard can be pointed out.
  const today = new Date().setHours(0, 0, 0, 0);
  const venues = shows
    .filter(show => show.setlistID === setlistID && (readDate(show.showdate)?.getTime() ?? 0) >= today)
    .map(show => show.venue);
  const heardBefore = (bitID: number) => {
    const last = lastAt(venues, outingsOf(bitID, data, new Date(today)));
    return last && (
      <span className='heard'>Done at {last.venue.trim()}, {last.date.toLocaleDateString([], { dateStyle: 'medium' })}</span>
    );
  };

  const bitOf = (item: SetlistItem) => item.isPlaintext ? undefined : bits.find(bit => bit.id === item.bitID);
  const nameOf = (item: SetlistItem) => item.isPlaintext ? item.plaintext : bitOf(item)?.title ?? '(deleted bit)';

  const lengths = items.map(item => bitOf(item)?.length ?? 0);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const goal = goalLength * 60;

  const available = bits
    .filter(bit => !bit.archive && !items.some(item => item.bitID === bit.id))
    .sort((a, b) => a.title.localeCompare(b.title));
  const found = available.filter(bit => hasTags(bit, tags) && bit.title.toLowerCase().includes(search.trim().toLowerCase()));

  let number = 0;

  return (
    <IonPage>
      <EditHead title='Setlist' backTo='/setlistList' saveError={saveError} onMore={() => setMenu(true)} />
      <IonContent>
        {setlist && (
          <div className='page'>
            <GrowingText className='titleInput' aria-label='Title' placeholder='Title' value={title} onChange={e => setTitle(e.target.value)} />
            <div className='setTotal'>
              <strong>{clock(total)}</strong>
              <label>
                of <input type='number' inputMode='numeric' min='0' aria-label='Goal in minutes' placeholder='0' value={goalLength || ''} onFocus={e => e.target.select()} onChange={e => setGoalLength(Math.max(0, Number(e.target.value)))} /> min
              </label>
              {goal > 0 && (
                <span className={`left ${total > goal ? 'over' : ''}`}>
                  {total > goal ? `${clock(total - goal)} over` : total === goal ? 'Full' : `${clock(goal - total)} to fill`}
                </span>
              )}
            </div>
            <TimeBar lengths={lengths} goal={goal} />

            {items.length > 0 ? (
              <IonReorderGroup disabled={false} onIonItemReorder={handleReorder} className='setItems'>
                {items.map(item => {
                  const bit = bitOf(item);
                  return (
                    <div className='setItem' key={item.id}>
                      <button onClick={() => setPicked(item)}>
                        <span className='num'>{item.isPlaintext ? '' : ++number}</span>
                        <span className={item.isPlaintext ? 'cue' : 'name'}>{nameOf(item)}{bit && heardBefore(bit.id)}</span>
                        {bit && (bit.length > 0
                          ? <span className='time'>{clock(bit.length)}</span>
                          : <span className='time none' aria-label='No length yet'>–:––</span>)}
                      </button>
                      <IonReorder><IonIcon icon={reorderTwoOutline} aria-label={`Move ${nameOf(item)}`} /></IonReorder>
                    </div>
                  );
                })}
              </IonReorderGroup>
            ) : <p className='empty'>Nothing in this set yet. Add bits, and reminders like “say hi to the host”.</p>}

            <div className='pair setAdd'>
              <button className='quiet' onClick={() => { setSearch(''); setTags([]); setAdding('bit'); }}>
                <IonIcon icon={add} aria-hidden='true' />Bit
              </button>
              <button className='quiet' onClick={() => setAdding('reminder')}>
                <IonIcon icon={add} aria-hidden='true' />Reminder
              </button>
            </div>
            <button className='big' disabled={items.length === 0} onClick={() => history.push(`/setlistPlay/${id}`)}>
              <IonIcon icon={play} aria-hidden='true' />Play set
            </button>
          </div>
        )}
      </IonContent>

      <IonModal isOpen={adding === 'bit'} onDidDismiss={() => setAdding(open => open === 'bit' ? null : open)}>
        <div className='sheet'>
          <div className='head'>
            <h1>Add a bit</h1>
            <button className='iconButton' aria-label='Close' onClick={() => setAdding(null)}><IonIcon icon={close} aria-hidden='true' /></button>
          </div>
          <div className='tools'>
            <SearchBox value={search} onChange={setSearch} placeholder={`Search ${plural(available.length, 'bit')}`} />
          </div>
          <TagFilter tags={allTags(available)} picked={tags} onChange={setTags} />
          <ul className='rows'>
            {found.map(bit => (
              <li key={bit.id}>
                <button className='row' onClick={() => {
                  setAdding(null);
                  addItem({ bitID: bit.id, isPlaintext: false, plaintext: '' });
                }}>
                  <span className='rowLine'>
                    <span className='name'>{bit.title || 'Untitled'}{heardBefore(bit.id)}</span>
                    {bit.length > 0 && <span className='time'>{clock(bit.length)}</span>}
                  </span>
                </button>
              </li>
            ))}
            {found.length === 0 && (
              <p className='empty'>{available.length > 0 ? 'Nothing matches that.' : 'Every bit you have is already in this set.'}</p>
            )}
          </ul>
        </div>
      </IonModal>

      <AskText
        isOpen={adding === 'reminder'}
        header='New reminder'
        placeholder='Say hi to the host'
        onClose={() => setAdding(null)}
        onSubmit={plaintext => addItem({ plaintext, isPlaintext: true })}
      />

      <Menu
        isOpen={picked !== null}
        onClose={() => setPicked(null)}
        header={picked ? nameOf(picked) : ''}
        items={picked ? [
          ...(bitOf(picked) ? [{ text: 'Open this bit', onPick: () => history.push(`/bitEdit/${picked.bitID}`) }] : []),
          { text: 'Remove from this set', danger: true, onPick: () => { removeItem(picked); } },
        ] : []}
      />
      <Menu
        isOpen={menu}
        onClose={() => setMenu(false)}
        header={title || 'Untitled'}
        detail={setlist ? historyLine(setlist) : undefined}
        items={[{ text: 'Make a copy', onPick: () => { copySetlist(); } }, { text: 'Delete', danger: true, onPick: () => setDeleting(true) }]}
      />
      <ConfirmDelete
        isOpen={deleting}
        onClose={() => setDeleting(false)}
        noun='setlist'
        message='The bits in it are kept. This cannot be undone.'
        onDelete={removeSetlist}
      />
    </IonPage>
  );
};

export default SetlistEdit;
