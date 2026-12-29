import React, { useState } from 'react';
import { IonContent, IonPage, useIonViewWillEnter } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import DatabaseService, { Bit } from './DatabaseService';
import { ListHead, ListTools, Stars, TagFilter } from '../components/ui';
import { allTags, hasTags } from './tags';
import { clock, plural } from '../format';

const byDate = (field: 'created' | 'modified') => (a: Bit, b: Bit) =>
  String(b[field]).localeCompare(String(a[field]));

const sorts = {
  az: { text: 'Title, A to Z', compare: (a: Bit, b: Bit) => a.title.localeCompare(b.title) },
  za: { text: 'Title, Z to A', compare: (a: Bit, b: Bit) => b.title.localeCompare(a.title) },
  changed: { text: 'Last changed', compare: byDate('modified') },
  newest: { text: 'Newest first', compare: byDate('created') },
  oldest: { text: 'Oldest first', compare: (a: Bit, b: Bit) => -byDate('created')(a, b) },
  rating: { text: 'Highest rated', compare: (a: Bit, b: Bit) => b.rating - a.rating || a.title.localeCompare(b.title) },
};
type Sort = keyof typeof sorts;

const BitList: React.FC = () => {
  const [bits, setBits] = useState<Bit[] | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('az');
  const [tags, setTags] = useState<string[]>([]);
  const [withArchived, setWithArchived] = useState(false);
  const history = useHistory();

  useIonViewWillEnter(() => {
    DatabaseService.getBits().then(found => {
      setBits(found);
      setTags(picked => picked.filter(tag => allTags(found).includes(tag))); // a tag can disappear with its last bit
    });
  });

  const addBit = async (title: string) => {
    const bit = { id: Date.now(), title, content: '', notes: '', length: 0, rating: 0, tags: [], archive: false } as unknown as Bit;
    await DatabaseService.addBit(bit);
    history.push(`/bitEdit/${bit.id}`);
  };

  const all = (bits ?? []).filter(bit => withArchived || !bit.archive);
  const term = search.trim().toLowerCase();
  const shown = all
    .filter(bit => hasTags(bit, tags) && [bit.title, bit.content, bit.notes, ...bit.tags].some(text => text.toLowerCase().includes(term)))
    .sort(sorts[sort].compare);

  return (
    <IonPage>
      <ListHead title='Bits' noun='Bit' onAdd={addBit} />
      <IonContent>
        <div className='page'>
          <ListTools
            search={search}
            onSearch={setSearch}
            placeholder={`Search ${plural(all.length, 'bit')}`}
            items={[
              ...(Object.keys(sorts) as Sort[]).map(key => ({
                text: sorts[key].text, selected: key === sort, onPick: () => setSort(key),
              })),
              { text: withArchived ? 'Hide archived bits' : 'Show archived bits', onPick: () => setWithArchived(!withArchived) },
            ]}
          />
          <TagFilter tags={allTags(all)} picked={tags} onChange={setTags} />
          <ul className='rows'>
            {shown.map(bit => (
              <li key={bit.id}>
                <button className='row' onClick={() => history.push(`/bitEdit/${bit.id}`)}>
                  <span className='rowLine'>
                    <span className='name'>{bit.title || 'Untitled'}</span>
                    {bit.length > 0
                      ? <span className='time'>{clock(bit.length)}</span>
                      : <span className='time none' aria-label='No length yet'>–:––</span>}
                  </span>
                  <span className='rowLine'>
                    <span className='preview'>{bit.content.trim() || 'No text yet'}</span>
                    {bit.archive && <span className='badge'>Archived</span>}
                    <Stars rating={bit.rating} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {bits && shown.length === 0 && (
            <p className='empty'>{term ? `Nothing matches “${search.trim()}”.` : tags.length ? 'No bits have all of those tags.' : 'No bits yet. Add your first one with the yellow button.'}</p>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default BitList;
