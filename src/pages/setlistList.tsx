import React, { useState } from 'react';
import { IonContent, IonPage, useIonViewWillEnter } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import DatabaseService, { Bit, Setlist, SetlistItem } from './DatabaseService';
import { ListHead, ListTools } from '../components/ui';
import { clock, plural } from '../format';

const SetlistList: React.FC = () => {
  const [setlists, setSetlists] = useState<Setlist[] | null>(null);
  const [items, setItems] = useState<SetlistItem[]>([]);
  const [bits, setBits] = useState<Bit[]>([]);
  const [search, setSearch] = useState('');
  const [ascending, setAscending] = useState(true);
  const history = useHistory();

  useIonViewWillEnter(() => {
    DatabaseService.getSetlists().then(setSetlists);
    DatabaseService.getSetlistItems().then(setItems);
    DatabaseService.getBits().then(setBits);
  });

  const addSetlist = async (title: string) => {
    const setlist = { id: Date.now(), title, archive: false };
    await DatabaseService.addSetlist(setlist as Setlist);
    history.push(`/setlistEdit/${setlist.id}`);
  };

  const term = search.trim().toLowerCase();
  const shown = (setlists ?? [])
    .filter(setlist => setlist.title.toLowerCase().includes(term))
    .sort((a, b) => a.title.localeCompare(b.title) * (ascending ? 1 : -1));

  const bitsIn = (setlist: Setlist) => items
    .filter(item => item.setlistID === setlist.id && !item.isPlaintext)
    .sort((a, b) => a.order - b.order)
    .flatMap(item => bits.find(bit => bit.id === item.bitID) ?? []);

  return (
    <IonPage>
      <ListHead title='Setlists' noun='Setlist' onAdd={addSetlist} />
      <IonContent>
        <div className='page'>
          <ListTools
            search={search}
            onSearch={setSearch}
            placeholder={`Search ${plural(setlists?.length ?? 0, 'setlist')}`}
            items={[
              { text: 'Title, A to Z', selected: ascending, onPick: () => setAscending(true) },
              { text: 'Title, Z to A', selected: !ascending, onPick: () => setAscending(false) },
            ]}
          />
          <ul className='rows'>
            {shown.map(setlist => {
              const own = bitsIn(setlist);
              return (
                <li key={setlist.id}>
                  <button className='row' onClick={() => history.push(`/setlistEdit/${setlist.id}`)}>
                    <span className='rowLine'>
                      <span className='name'>{setlist.title || 'Untitled'}</span>
                      <span className='time'>{clock(own.reduce((sum, bit) => sum + bit.length, 0))}</span>
                    </span>
                    <span className='rowLine'>
                      <span className='preview'>{own.map(bit => bit.title).join(', ') || 'No bits yet'}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {setlists && shown.length === 0 && (
            <p className='empty'>{term ? `Nothing matches “${search.trim()}”.` : 'No setlists yet. Add one with the yellow button, then fill it with bits.'}</p>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default SetlistList;
