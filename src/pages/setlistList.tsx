import React from 'react';
import { IonContent, IonPage } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { add } from './database';
import { entriesOf } from './setlists';
import { useStored } from './useStored';
import { ListHead, Row, TITLE_SORTS, useListTools } from '../components/ui';
import { clock, sum, titleOf } from '../format';

const SetlistList: React.FC = () => {
  const { data } = useStored();
  const { sort, matches, tools, empty } = useListTools('setlist', TITLE_SORTS, false);
  const history = useHistory();

  const open = (id: number) => history.push(`/setlistEdit/${id}`);

  const all = data?.setlists ?? [];
  const shown = all.filter(setlist => matches(setlist.title)).sort(TITLE_SORTS[sort].compare);

  return (
    <IonPage>
      <ListHead title='Setlists' noun='Setlist' onAdd={async title => open(await add('setlists', { title }))} />
      <IonContent>
        <div className='page'>
          {tools(all.length)}
          <ul className='rows'>
            {data && shown.map(setlist => {
              const bits = entriesOf(setlist.id, data).filter(entry => entry.bit);
              return (
                <Row
                  key={setlist.id}
                  name={titleOf(setlist)}
                  time={<span className='time'>{clock(sum(bits.map(bit => bit.length)))}</span>}
                  onClick={() => open(setlist.id)}
                >
                  <span className='preview'>{bits.map(bit => bit.name).join(', ') || 'No bits yet'}</span>
                </Row>
              );
            })}
          </ul>
          {data && shown.length === 0 && empty('No setlists yet. Add one with the yellow button, then fill it with bits.')}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default SetlistList;
