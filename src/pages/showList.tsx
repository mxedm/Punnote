import React, { useState } from 'react';
import { IonContent, IonIcon, IonPage, useIonViewWillEnter } from '@ionic/react';
import { play } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import DatabaseService, { Bit, Setlist, SetlistItem, Show } from './DatabaseService';
import { ListHead, ListTools, Stars } from '../components/ui';
import { clock, plural, readDate, timeOfDay } from '../format';

type Sort = 'date' | 'az' | 'za';

const when = (show: Show) => readDate(show.showdate)?.getTime() ?? null;

// A show stays "next" for a few hours after it starts, so Play is still there when you go on late.
const STILL_ON = 6 * 60 * 60 * 1000;

const ShowList: React.FC = () => {
  const [shows, setShows] = useState<Show[] | null>(null);
  const [setlists, setSetlists] = useState<Setlist[]>([]);
  const [items, setItems] = useState<SetlistItem[]>([]);
  const [bits, setBits] = useState<Bit[]>([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('date');
  const [withArchived, setWithArchived] = useState(false);
  const history = useHistory();

  useIonViewWillEnter(() => {
    DatabaseService.getShows().then(setShows);
    DatabaseService.getSetlists().then(setSetlists);
    DatabaseService.getSetlistItems().then(setItems);
    DatabaseService.getBits().then(setBits);
  });

  const addShow = async (title: string) => {
    const tonight = new Date();
    tonight.setHours(19, 0, 0, 0);
    const show = {
      id: Date.now(), title, venue: '', notes: '', showdate: tonight, setlength: 0, compensation: 0,
      mediaurl: '', type: '', setlistID: 0, rating: 0, archive: false,
    };
    await DatabaseService.addShow(show as unknown as Show);
    history.push(`/showEdit/${show.id}`);
  };

  const open = (show: Show) => history.push(`/showEdit/${show.id}`);

  const all = (shows ?? []).filter(show => withArchived || !show.archive);
  const term = search.trim().toLowerCase();
  const shown = all.filter(show => [show.title, show.venue].some(text => text.toLowerCase().includes(term)));

  const cutoff = Date.now() - STILL_ON;
  const upcoming = shown
    .filter(show => (when(show) ?? 0) >= cutoff)
    .sort((a, b) => when(a)! - when(b)!);
  const past = shown
    .filter(show => when(show) !== null && when(show)! < cutoff)
    .sort((a, b) => when(b)! - when(a)!);
  const undated = shown.filter(show => when(show) === null);
  const next = term ? undefined : upcoming.find(show => !show.archive);

  const row = (show: Show) => {
    const date = readDate(show.showdate);
    const thisYear = date?.getFullYear() === new Date().getFullYear();
    return (
      <li key={show.id}>
        <button className='showRow' onClick={() => open(show)}>
          <span className='day'>
            {date ? date.getDate() : '–'}
            {date && <small>{date.toLocaleDateString([], thisYear ? { month: 'short' } : { month: 'short', year: 'numeric' })}</small>}
          </span>
          <span>
            <span className='showName'>{show.title || 'Untitled'}</span>
            <span className='where'>{[show.venue, date && timeOfDay(date), show.archive && 'Archived'].filter(Boolean).join(', ')}</span>
          </span>
          <Stars rating={show.rating} />
        </button>
      </li>
    );
  };

  const group = (title: string, list: Show[], className = '') => list.length > 0 && (
    <section className={className}>
      <h2 className='group'>{title}</h2>
      <ul className='rows'>{list.map(row)}</ul>
    </section>
  );

  const hero = (show: Show) => {
    const date = readDate(show.showdate)!;
    const setlist = setlists.find(({ id }) => id === show.setlistID);
    const length = items
      .filter(item => setlist && item.setlistID === setlist.id)
      .reduce((sum, item) => sum + (bits.find(bit => bit.id === item.bitID)?.length ?? 0), 0);
    return (
      <section className='hero' aria-label='Next show'>
        <button className='heroOpen' onClick={() => open(show)}>
          <span className='heroWhen'>
            {date.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}, {timeOfDay(date)}
          </span>
          <span className='heroTitle'>{show.title || 'Untitled'}</span>
          <span className='heroVenue'>{show.venue}</span>
        </button>
        {setlist ? (
          <button className='heroPlay' onClick={() => history.push(`/setlistPlay/${setlist.id}?show=${show.id}`)}>
            <IonIcon icon={play} aria-hidden='true' />
            <span>Play {setlist.title}</span>
            <span>{clock(length)}</span>
          </button>
        ) : (
          <button className='heroPlay' onClick={() => open(show)}><span>Choose a setlist</span></button>
        )}
      </section>
    );
  };

  return (
    <IonPage>
      <ListHead title='Shows' noun='Show' onAdd={addShow} />
      <IonContent>
        <div className='page'>
          <ListTools
            search={search}
            onSearch={setSearch}
            placeholder={`Search ${plural(all.length, 'show')}`}
            items={[
              { text: 'By date', selected: sort === 'date', onPick: () => setSort('date') },
              { text: 'Title, A to Z', selected: sort === 'az', onPick: () => setSort('az') },
              { text: 'Title, Z to A', selected: sort === 'za', onPick: () => setSort('za') },
              { text: withArchived ? 'Hide archived shows' : 'Show archived shows', onPick: () => setWithArchived(!withArchived) },
            ]}
          />
          {sort === 'date' ? (
            <>
              {next && hero(next)}
              {group('Coming up', upcoming.filter(show => show !== next))}
              {group('No date', undated)}
              {group('Past', past, 'past')}
            </>
          ) : (
            <ul className='rows'>
              {[...shown].sort((a, b) => a.title.localeCompare(b.title) * (sort === 'az' ? 1 : -1)).map(row)}
            </ul>
          )}
          {shows && shown.length === 0 && (
            <p className='empty'>{term ? `Nothing matches “${search.trim()}”.` : 'No shows yet. Add your next one with the yellow button.'}</p>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default ShowList;
