import React, { useState } from 'react';
import { IonContent, IonPage } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { add, Bit } from './database';
import { useStored } from './useStored';
import { Length, ListHead, Row, Stars, TagFilter, TITLE_SORTS, useListTools } from '../components/ui';
import { allTags, hasTags } from './tags';
import { titleOf } from '../format';

const newest = (a: Bit, b: Bit) => b.created.localeCompare(a.created);

const sorts = {
  ...TITLE_SORTS,
  changed: { text: 'Last changed', compare: (a: Bit, b: Bit) => b.modified.localeCompare(a.modified) },
  newest: { text: 'Newest first', compare: newest },
  oldest: { text: 'Oldest first', compare: (a: Bit, b: Bit) => newest(b, a) },
  rating: { text: 'Highest rated', compare: (a: Bit, b: Bit) => b.rating - a.rating || TITLE_SORTS.az.compare(a, b) },
};

const BitList: React.FC = () => {
  const { data } = useStored();
  const [pickedTags, setPickedTags] = useState<string[]>([]);
  const { sort, isListed, matches, tools, empty } = useListTools('bit', sorts);
  const history = useHistory();

  const open = (id: number) => history.push(`/bitEdit/${id}`);

  const all = (data?.bits ?? []).filter(isListed);
  const tags = allTags(all);
  // A picked tag can go away with its last bit, or when archived bits are hidden.
  const picked = pickedTags.filter(tag => tags.includes(tag));
  const shown = all
    .filter(bit => hasTags(bit, picked) && matches(bit.title, bit.content, bit.notes, ...bit.tags))
    .sort(sorts[sort].compare);

  return (
    <IonPage>
      <ListHead title='Bits' noun='Bit' onAdd={async title => open(await add('bits', { title }))} />
      <IonContent>
        <div className='page'>
          {tools(all.length)}
          <TagFilter tags={tags} picked={picked} onChange={setPickedTags} />
          <ul className='rows'>
            {shown.map(bit => (
              <Row key={bit.id} name={titleOf(bit)} time={<Length seconds={bit.length} />} onClick={() => open(bit.id)}>
                <span className='preview'>{bit.content.trim() || 'No text yet'}</span>
                {bit.archive && <span className='badge'>Archived</span>}
                <Stars rating={bit.rating} />
              </Row>
            ))}
          </ul>
          {data && shown.length === 0 && empty(picked.length > 0
            ? 'No bits have all of those tags.'
            : 'No bits yet. Add your first one with the yellow button.')}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default BitList;
