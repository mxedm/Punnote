import React from 'react';
import { IonContent, IonIcon, IonPage } from '@ionic/react';
import { play } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { add, Show } from './database';
import { entriesOf } from './setlists';
import { useStored } from './useStored';
import { ListHead, Stars, TITLE_SORTS, useListTools } from '../components/ui';
import { clock, readDate, sum, timeOfDay, titleOf } from '../format';

const sorts = { date: { text: 'By date' }, ...TITLE_SORTS };

const when = (show: Show) => readDate(show.showdate)?.getTime() ?? null;

// A show stays "next" for a few hours after it starts, so Play is still there when you go on late.
const STILL_ON = 6 * 60 * 60 * 1000;

const ShowList: React.FC = () => {
  const { data } = useStored();
  const { sort, searching, isListed, matches, tools, empty } = useListTools('show', sorts);
  const history = useHistory();

  const open = (id: number) => history.push(`/showEdit/${id}`);

  const addShow = async (title: string) => {
    const tonight = new Date();
    tonight.setHours(19, 0, 0, 0);
    open(await add('shows', { title, showdate: tonight.toISOString() }));
  };

  const all = (data?.shows ?? []).filter(isListed);
  const shown = all.filter(show => matches(show.title, show.venue));

  const cutoff = Date.now() - STILL_ON;
  const upcoming = shown
    .filter(show => (when(show) ?? 0) >= cutoff)
    .sort((a, b) => when(a)! - when(b)!);
  const past = shown
    .filter(show => when(show) !== null && when(show)! < cutoff)
    .sort((a, b) => when(b)! - when(a)!);
  const undated = shown.filter(show => when(show) === null);
  const next = searching ? undefined : upcoming.find(show => !show.archive);

  const row = (show: Show) => {
    const date = readDate(show.showdate);
    const thisYear = date?.getFullYear() === new Date().getFullYear();
    return (
      <li key={show.id}>
        <button className='showRow' onClick={() => open(show.id)}>
          <span className='day'>
            {date ? date.getDate() : '–'}
            {date && <small>{date.toLocaleDateString([], thisYear ? { month: 'short' } : { month: 'short', year: 'numeric' })}</small>}
          </span>
          <span>
            <span className='showName'>{titleOf(show)}</span>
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
    const setlist = data?.setlists.find(({ id }) => id === show.setlistID);
    return (
      <section className='hero' aria-label='Next show'>
        <button className='heroOpen' onClick={() => open(show.id)}>
          <span className='heroWhen'>
            {date.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}, {timeOfDay(date)}
          </span>
          <span className='heroTitle'>{titleOf(show)}</span>
          <span className='heroVenue'>{show.venue}</span>
        </button>
        {data && setlist ? (
          <button className='heroPlay' onClick={() => history.push(`/setlistPlay/${setlist.id}?show=${show.id}`)}>
            <IonIcon icon={play} aria-hidden='true' />
            <span>Play {setlist.title}</span>
            <span>{clock(sum(entriesOf(setlist.id, data).map(entry => entry.length)))}</span>
          </button>
        ) : (
          <button className='heroPlay' onClick={() => open(show.id)}><span>Choose a setlist</span></button>
        )}
      </section>
    );
  };

  return (
    <IonPage>
      <ListHead title='Shows' noun='Show' onAdd={addShow} />
      <IonContent>
        <div className='page'>
          {tools(all.length)}
          {sort === 'date' ? (
            <>
              {next && hero(next)}
              {group('Coming up', upcoming.filter(show => show !== next))}
              {group('No date', undated)}
              {group('Past', past, 'past')}
            </>
          ) : (
            <ul className='rows'>
              {[...shown].sort(sorts[sort].compare).map(row)}
            </ul>
          )}
          {data && shown.length === 0 && empty('No shows yet. Add your next one with the yellow button.')}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default ShowList;
