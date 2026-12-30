import React, { useState } from 'react';
import { IonContent, IonIcon, IonModal, IonPage, IonReorder, IonReorderGroup, ItemReorderEventDetail } from '@ionic/react';
import { add, close, reorderTwoOutline } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { addSetlistItem, copySetlist, orderSetlistItems, remove, removeSetlistItem } from './database';
import { entriesOf, SetEntry } from './setlists';
import { useItem } from './useStored';
import {
  AskText, EditHead, Length, Menu, PlayButton, Row, SearchBox, TagFilter, TimeBar, TITLE_SORTS, TitleInput
} from '../components/ui';
import { lastAt, outingsOf } from './history';
import { allTags, hasTags } from './tags';
import { clock, plural, readDate, shortDate, sum, titleOf } from '../format';

const SetlistEdit: React.FC = () => {
  const { id, item: setlist, change, saveError, data, reload } = useItem('setlists');
  const history = useHistory();
  const [adding, setAdding] = useState<'bit' | 'reminder' | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<SetEntry | null>(null);

  const entries = data ? entriesOf(id, data) : [];

  const handleReorder = async (event: CustomEvent<ItemReorderEventDetail>) => {
    const ids = entries.map(entry => entry.id);
    ids.splice(event.detail.to, 0, ...ids.splice(event.detail.from, 1));
    event.detail.complete(false); // React puts the rows in their new places
    await orderSetlistItems(ids);
    await reload();
  };

  const addEntry = async (content: { bitID: number } | { plaintext: string }) => {
    await addSetlistItem(id, content);
    await reload();
  };

  const removeEntry = async (entry: SetEntry) => {
    await removeSetlistItem(entry.id);
    await reload();
  };

  // Rooms this set is headed for, so bits they have already heard can be pointed out.
  const today = new Date().setHours(0, 0, 0, 0);
  const venues = (data?.shows ?? [])
    .filter(show => show.setlistID === id && (readDate(show.showdate)?.getTime() ?? 0) >= today)
    .map(show => show.venue);
  const heardBefore = (bitID: number) => {
    const last = data && lastAt(venues, outingsOf(bitID, data, new Date(today)));
    return last && <span className='heard'>Done at {last.venue.trim()}, {shortDate(last.date)}</span>;
  };

  const lengths = entries.map(entry => entry.length);
  const total = sum(lengths);
  const goal = (setlist?.goalLength ?? 0) * 60;

  const available = (data?.bits ?? [])
    .filter(bit => !bit.archive && !entries.some(entry => entry.bitID === bit.id))
    .sort(TITLE_SORTS.az.compare);
  const found = available.filter(bit => hasTags(bit, tags) && bit.title.toLowerCase().includes(search.trim().toLowerCase()));

  let number = 0;

  return (
    <IonPage>
      <EditHead
        noun='Setlist'
        item={setlist}
        backTo='/setlistList'
        saveError={saveError}
        options={[{ text: 'Make a copy', onPick: async () => history.push(`/setlistEdit/${await copySetlist(id)}`) }]}
        deleteWarning='The bits in it are kept. This cannot be undone.'
        onDelete={() => remove('setlists', id)}
      />
      <IonContent>
        {setlist && (
          <div className='page'>
            <TitleInput value={setlist.title} onChange={title => change({ title })} />
            <div className='setTotal'>
              <strong>{clock(total)}</strong>
              <label>
                of <input type='number' inputMode='numeric' min='0' aria-label='Goal in minutes' placeholder='0' value={setlist.goalLength || ''} onFocus={e => e.target.select()} onChange={e => change({ goalLength: Math.max(0, Number(e.target.value)) })} /> min
              </label>
              {goal > 0 && (
                <span className={`left ${total > goal ? 'over' : ''}`}>
                  {total > goal ? `${clock(total - goal)} over` : total === goal ? 'Full' : `${clock(goal - total)} to fill`}
                </span>
              )}
            </div>
            <TimeBar lengths={lengths} goal={goal} />

            {entries.length > 0 ? (
              <IonReorderGroup disabled={false} onIonItemReorder={handleReorder} className='setItems'>
                {entries.map(entry => (
                  <div className='setItem' key={entry.id}>
                    <button onClick={() => setPicked(entry)}>
                      <span className='num'>{entry.isPlaintext ? '' : ++number}</span>
                      <span className={entry.isPlaintext ? 'cue' : 'name'}>{entry.name}{entry.bit && heardBefore(entry.bit.id)}</span>
                      {entry.bit && <Length seconds={entry.length} />}
                    </button>
                    <IonReorder><IonIcon icon={reorderTwoOutline} aria-label={`Move ${entry.name}`} /></IonReorder>
                  </div>
                ))}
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
            <PlayButton disabled={entries.length === 0} onClick={() => history.push(`/setlistPlay/${id}`)} />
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
              <Row
                key={bit.id}
                name={<>{titleOf(bit)}{heardBefore(bit.id)}</>}
                time={bit.length > 0 && <Length seconds={bit.length} />}
                onClick={() => {
                  setAdding(null);
                  addEntry({ bitID: bit.id });
                }}
              />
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
        onSubmit={plaintext => addEntry({ plaintext })}
      />

      <Menu
        isOpen={picked !== null}
        onClose={() => setPicked(null)}
        header={picked?.name}
        items={picked ? [
          ...(picked.bit ? [{ text: 'Open this bit', onPick: () => history.push(`/bitEdit/${picked.bitID}`) }] : []),
          { text: 'Remove from this set', danger: true, onPick: () => { removeEntry(picked); } },
        ] : []}
      />
    </IonPage>
  );
};

export default SetlistEdit;
